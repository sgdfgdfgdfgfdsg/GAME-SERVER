using System;
using System.Collections.Generic;
using System.Linq;
using Oxide.Core;
using UnityEngine;

namespace Oxide.Plugins
{
    [Info("TugboatSpawner", "Rusty.Lub", "1.2.0")]
    [Description("Maintains a global Tugboat population and respawns destroyed boats after a delay.")]
    public class TugboatSpawner : RustPlugin
    {
        private const string TugboatPrefab = "assets/content/vehicles/boats/tugboat/tugboat.prefab";
        private const float SpawnPointClearRadius = 28f;
        private const float RetryDelaySeconds = 300f;
        private const int GlobalLimit = 6;

        private PluginConfig config;
        private StoredData storedData;
        private readonly List<SpawnPoint> spawnPoints = new List<SpawnPoint>();
        private readonly Dictionary<double, Timer> respawnTimers = new Dictionary<double, Timer>();
        private bool initialized;
        private bool filling;
        private int nextSpawnPoint;

        private class PluginConfig
        {
            public int MaxTugboats = GlobalLimit;
            public float RespawnMinutes = 90f;
            public float RespawnMaxMinutes = 120f;
            public bool SmallHarbor = true;
            public bool LargeHarbor = true;
            public bool VerboseLogging = true;
        }

        private class StoredData
        {
            public List<double> PendingRespawnsUtc = new List<double>();
        }

        private class SpawnPoint
        {
            public MonumentInfo Monument;
            public Vector3 Position;
            public Quaternion Rotation;
            public string Label;
        }

        protected override void LoadDefaultConfig()
        {
            config = new PluginConfig();
            SaveConfig();
        }

        protected override void LoadConfig()
        {
            base.LoadConfig();
            try
            {
                config = Config.ReadObject<PluginConfig>();
                if (config == null) throw new Exception("Empty configuration");
            }
            catch
            {
                PrintWarning("Invalid config; defaults were created.");
                LoadDefaultConfig();
            }

            config.MaxTugboats = GlobalLimit;
            config.RespawnMinutes = Mathf.Clamp(config.RespawnMinutes, 90f, 1440f);
            config.RespawnMaxMinutes = Mathf.Clamp(config.RespawnMaxMinutes, config.RespawnMinutes, 1440f);
            SaveConfig();
        }

        private void Init()
        {
            try
            {
                storedData = Interface.Oxide.DataFileSystem.ReadObject<StoredData>(Name);
            }
            catch
            {
                storedData = null;
            }

            if (storedData == null) storedData = new StoredData();
            if (storedData.PendingRespawnsUtc == null)
                storedData.PendingRespawnsUtc = new List<double>();
        }

        private void OnServerInitialized()
        {
            BuildSpawnPoints();
            initialized = true;

            int before = CountTugboats();
            Puts("Starting initial fill. Existing Tugboats: " + before + "/" + config.MaxTugboats + ". Spawn points: " + spawnPoints.Count + ".");

            // Preserve pending respawns across restarts and only fill slots with no saved timer.
            ClearRespawnTimers();
            RestoreRespawnTimers();
            FillMissingTugboats(true);
            EnsureRespawnTimersForMissingTugboats();
            SavePendingTimers();
        }

        private void Unload()
        {
            SavePendingTimers();
            ClearRespawnTimers();
            initialized = false;
        }

        private void OnEntityKill(BaseNetworkable entity)
        {
            if (!initialized || entity == null || !(entity is Tugboat)) return;

            timer.Once(2f, delegate
            {
                if (!initialized) return;
                EnsureRespawnTimersForMissingTugboats();
            });
        }

        [ConsoleCommand("tugboat.spawn")]
        private void ConsoleSpawnTugboats(ConsoleSystem.Arg arg)
        {
            if (arg == null) return;
            BasePlayer player = arg.Player();
            if (player != null && player.net != null && player.net.connection != null && player.net.connection.authLevel < 2)
            {
                arg.ReplyWith("Permission denied. Server console or admin only.");
                return;
            }

            int spawned = FillMissingTugboats();
            arg.ReplyWith("Tugboat fill finished. Spawned: " + spawned + "; total: " + CountTugboats() + "/" + config.MaxTugboats + ".");
        }

        private void BuildSpawnPoints()
        {
            spawnPoints.Clear();
            MonumentInfo[] monuments = UnityEngine.Object.FindObjectsOfType<MonumentInfo>();
            foreach (MonumentInfo monument in monuments)
            {
                if (monument == null) continue;
                string name = monument.name.ToLowerInvariant();
                bool small = name.Contains("harbor_1");
                bool large = name.Contains("harbor_2");
                if ((!small && !large) || (small && !config.SmallHarbor) || (large && !config.LargeHarbor)) continue;

                if (small)
                {
                    AddPoint(monument, new Vector3(53.95f, -1.79f, 137.83f), Quaternion.Euler(0f, 2.31f, 0f), "Small Harbor A");
                    AddPoint(monument, new Vector3(-37.1f, -1.85f, 158.23f), Quaternion.Euler(0f, 353.16f, 0f), "Small Harbor B");
                }
                else
                {
                    AddPoint(monument, new Vector3(120.75f, -1.12f, 113.3f), Quaternion.Euler(0f, 358.36f, 0f), "Large Harbor A");
                    AddPoint(monument, new Vector3(145.24f, -1.27f, -23.59f), Quaternion.Euler(0f, 90.77f, 0f), "Large Harbor B");
                }
            }
            Puts("Prepared " + spawnPoints.Count + " harbor spawn points.");
            if (spawnPoints.Count == 0) PrintError("No enabled Small/Large Harbor spawn points found.");
        }

        private void AddPoint(MonumentInfo monument, Vector3 localPosition, Quaternion localRotation, string label)
        {
            spawnPoints.Add(new SpawnPoint
            {
                Monument = monument,
                Position = monument.transform.TransformPoint(localPosition),
                Rotation = monument.transform.rotation * localRotation,
                Label = label + " (" + monument.name + ")"
            });
        }

        private int CountTugboats()
        {
            int count = 0;
            foreach (BaseNetworkable item in BaseNetworkable.serverEntities)
            {
                Tugboat boat = item as Tugboat;
                if (boat != null && !boat.IsDestroyed) count++;
            }
            return count;
        }

        private int FillMissingTugboats(bool reserveScheduledRespawns = false)
        {
            if (filling) return 0;
            filling = true;
            int spawned = 0;
            try
            {
                int missing = config.MaxTugboats - CountTugboats() - (reserveScheduledRespawns ? respawnTimers.Count : 0);
                while (missing > 0)
                {
                    if (!TrySpawnTugboat()) break;
                    spawned++;
                    missing = config.MaxTugboats - CountTugboats() - (reserveScheduledRespawns ? respawnTimers.Count : 0);
                }
            }
            finally
            {
                filling = false;
            }

            int total = CountTugboats();
            Puts("Fill attempt complete. Created: " + spawned + "; active: " + total + "/" + config.MaxTugboats + ".");
            if (total < config.MaxTugboats && spawnPoints.Count > 0)
                PrintWarning("Only " + total + "/" + config.MaxTugboats + " Tugboats are active. Check harbor spawn point clearance and coordinates.");
            return spawned;
        }

        private bool TrySpawnTugboat()
        {
            if (spawnPoints.Count == 0 || CountTugboats() >= config.MaxTugboats) return false;

            for (int i = 0; i < spawnPoints.Count; i++)
            {
                int index = (nextSpawnPoint + i) % spawnPoints.Count;
                SpawnPoint point = spawnPoints[index];
                if (point.Monument == null || HasTugboatNear(point.Position, SpawnPointClearRadius)) continue;

                BaseEntity entity = GameManager.server.CreateEntity(TugboatPrefab, point.Position, point.Rotation);
                if (entity == null)
                {
                    PrintError("CreateEntity returned null for " + TugboatPrefab);
                    return false;
                }

                entity.enableSaving = true;
                entity.Spawn();
                Tugboat created = entity as Tugboat;
                if (created == null || created.IsDestroyed)
                {
                    PrintWarning("Tugboat did not survive Spawn() at " + point.Label + ".");
                    return false;
                }

                nextSpawnPoint = (index + 1) % spawnPoints.Count;
                Log("Spawned at " + point.Label + ".");
                return true;
            }
            return false;
        }

        private bool HasTugboatNear(Vector3 position, float radius)
        {
            float radiusSqr = radius * radius;
            foreach (BaseNetworkable item in BaseNetworkable.serverEntities)
            {
                Tugboat boat = item as Tugboat;
                if (boat == null || boat.IsDestroyed) continue;
                if ((boat.transform.position - position).sqrMagnitude <= radiusSqr) return true;
            }
            return false;
        }

        private float GetRespawnDelaySeconds()
        {
            return UnityEngine.Random.Range(config.RespawnMinutes, config.RespawnMaxMinutes) * 60f;
        }

        private void EnsureRespawnTimersForMissingTugboats()
        {
            int missing = config.MaxTugboats - CountTugboats() - respawnTimers.Count;
            while (missing > 0)
            {
                ScheduleRespawn(GetRespawnDelaySeconds());
                missing--;
            }
        }

        private void ScheduleRespawn(float delaySeconds)
        {
            double due = DateTime.UtcNow.AddSeconds(delaySeconds).Subtract(new DateTime(1970, 1, 1)).TotalSeconds;
            while (respawnTimers.ContainsKey(due)) due += 0.001d;
            Timer handle = timer.Once(Mathf.Max(1f, delaySeconds), delegate { RespawnTimerElapsed(due); });
            respawnTimers[due] = handle;
            SavePendingTimers();
            Log("Respawn scheduled in " + Mathf.CeilToInt(delaySeconds / 60f) + " minute(s).");
        }

        private void RespawnTimerElapsed(double due)
        {
            if (!initialized) return;
            Timer handle;
            if (respawnTimers.TryGetValue(due, out handle))
            {
                if (handle != null) handle.Destroy();
                respawnTimers.Remove(due);
            }

            if (CountTugboats() < config.MaxTugboats)
            {
                if (!TrySpawnTugboat())
                {
                    // A blocked harbor point is retried soon, not after another full respawn interval.
                    ScheduleRespawn(RetryDelaySeconds);
                }
            }
            EnsureRespawnTimersForMissingTugboats();
            SavePendingTimers();
        }

        private void RestoreRespawnTimers()
        {
            double now = DateTime.UtcNow.Subtract(new DateTime(1970, 1, 1)).TotalSeconds;
            int slotsToRestore = Math.Max(0, config.MaxTugboats - CountTugboats());
            List<double> saved = storedData.PendingRespawnsUtc
                .Where(x => x > 0)
                .Distinct()
                .OrderBy(x => x)
                .Take(slotsToRestore)
                .ToList();
            storedData.PendingRespawnsUtc.Clear();
            foreach (double due in saved)
            {
                float remaining = (float)(due - now);
                ScheduleRespawn(remaining < 1f ? 1f : remaining);
            }
            SavePendingTimers();
        }

        private void ClearRespawnTimers()
        {
            foreach (Timer handle in respawnTimers.Values)
                if (handle != null) handle.Destroy();
            respawnTimers.Clear();
        }

        private void SavePendingTimers()
        {
            if (storedData == null) return;
            storedData.PendingRespawnsUtc = respawnTimers.Keys.OrderBy(x => x).ToList();
            Interface.Oxide.DataFileSystem.WriteObject(Name, storedData);
        }

        private void Log(string message)
        {
            if (config != null && config.VerboseLogging) Puts(message);
        }
    }
}
