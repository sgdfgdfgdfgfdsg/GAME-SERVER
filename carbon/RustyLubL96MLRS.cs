using System;
using UnityEngine;

namespace Oxide.Plugins
{
    [Info("RustyLubL96MLRS", "Rusty.Lub", "1.0.0")]
    [Description("Owner-only L96 hits call a 12-rocket vertical MLRS strike.")]
    public class RustyLubL96MLRS : RustPlugin
    {
        private const string RocketPrefab = "assets/content/vehicles/mlrs/rocket_mlrs.prefab";
        private const int RocketCount = 12;
        private const float StrikeDelay = 1f;
        private const float SpawnHeight = 38f;
        private const float DownwardSpeed = 42f;
        private const float SpreadRadius = 11f;

        private object OnPlayerAttack(BasePlayer player, HitInfo info)
        {
            if (player == null || info == null || info.HitPositionWorld == Vector3.zero)
                return null;

            if (player.net == null || player.net.connection == null ||
                player.net.connection.authLevel != 2)
                return null;

            if (!IsL96Hit(info))
                return null;

            Vector3 target = info.HitPositionWorld;
            timer.Once(StrikeDelay, () =>
            {
                if (this == null || !isLoaded)
                    return;

                SpawnStrike(player, target);
            });

            return null;
        }

        private bool IsL96Hit(HitInfo info)
        {
            BaseEntity weapon = info.WeaponPrefab;
            if (weapon == null)
                return false;

            string prefabName = weapon.ShortPrefabName;
            return string.Equals(prefabName, "rifle_l96", StringComparison.OrdinalIgnoreCase) ||
                   string.Equals(prefabName, "rifle.l96", StringComparison.OrdinalIgnoreCase);
        }

        private void SpawnStrike(BasePlayer attacker, Vector3 target)
        {
            for (int i = 0; i < RocketCount; i++)
            {
                float angle = (Mathf.PI * 2f * i) / RocketCount;
                float radius = i == 0 ? 0f : SpreadRadius;
                Vector3 offset = new Vector3(Mathf.Cos(angle) * radius, 0f, Mathf.Sin(angle) * radius);
                Vector3 spawnPosition = target + offset + Vector3.up * SpawnHeight;

                TimedExplosive rocket = GameManager.server.CreateEntity(RocketPrefab, spawnPosition) as TimedExplosive;
                if (rocket == null)
                {
                    PrintWarning("Could not create MLRS rocket from prefab: " + RocketPrefab);
                    continue;
                }

                rocket.creatorEntity = attacker;
                rocket.timerAmountMin = 150f;
                rocket.timerAmountMax = 150f;

                ServerProjectile projectile = rocket.GetComponent<ServerProjectile>();
                if (projectile == null)
                {
                    rocket.Kill();
                    PrintWarning("MLRS rocket prefab has no ServerProjectile component.");
                    continue;
                }

                projectile.gravityModifier = 1f;
                projectile.InitializeVelocity(Vector3.down * DownwardSpeed);
                rocket.Spawn();
            }
        }
    }
}
