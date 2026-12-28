using System;
using System.Collections.Generic;
using Newtonsoft.Json;
using Oxide.Core.Libraries;

namespace Oxide.Plugins
{
    [Info("RustyLubScheduledRestart", "Rusty.Lub", "1.3.0")]
    [Description("Schedules daily restarts and announces every restart countdown to Discord.")]
    public class RustyLubScheduledRestart : RustPlugin
    {
        private const int UtcOffsetHours = 3;
        private const int RestartRequestHour = 18;
        private const int RestartRequestMinute = 50;
        private const int RestartCountdownSeconds = 600;

        private PluginConfig config;
        private Timer scheduleTimer;
        private string lastRequestDate;
        private int lastAnnouncedSeconds = -1;
        private double lastAnnouncementTime;

        private class PluginConfig
        {
            [JsonProperty("Discord webhook URL")]
            public string DiscordWebhookUrl = "";
        }

        protected override void LoadDefaultConfig()
        {
            config = new PluginConfig();
            SaveConfig();
        }

        private void Init()
        {
            config = Config.ReadObject<PluginConfig>() ?? new PluginConfig();
            if (string.IsNullOrWhiteSpace(config.DiscordWebhookUrl))
                PrintWarning("Discord webhook URL is not configured. Restart announcements are disabled.");
        }

        private void OnServerInitialized()
        {
            scheduleTimer = timer.Every(5f, CheckSchedule);
            Puts("Scheduled restart request armed for 18:50 Moscow time.");
            CheckSchedule();
        }

        private void Unload()
        {
            scheduleTimer?.Destroy();
            scheduleTimer = null;
        }

        // Carbon/Oxide server-console hook. Handles manual restart commands with any positive seconds value.
        private object OnServerCommand(ConsoleSystem.Arg arg)
        {
            if (arg?.cmd == null)
                return null;

            string commandName = (arg.cmd.FullName ?? arg.cmd.Name ?? "").Trim();
            if (!string.Equals(commandName, "restart", StringComparison.OrdinalIgnoreCase))
                return null;

            if (arg.Args == null || arg.Args.Length == 0)
                return null;

            int seconds;
            if (!int.TryParse(arg.Args[0], out seconds) || seconds <= 0)
                return null;

            AnnounceRestartCountdown(seconds);
            return null;
        }

        private void CheckSchedule()
        {
            DateTime moscowNow = DateTime.UtcNow.AddHours(UtcOffsetHours);

            if (moscowNow.Hour != RestartRequestHour ||
                moscowNow.Minute != RestartRequestMinute)
                return;

            string today = moscowNow.ToString("yyyy-MM-dd");
            if (lastRequestDate == today)
                return;

            lastRequestDate = today;

            Puts("Sending scheduled command: restart 600");
            AnnounceRestartCountdown(RestartCountdownSeconds);
            ConsoleSystem.Run(
                ConsoleSystem.Option.Server.Quiet(),
                $"restart {RestartCountdownSeconds}"
            );
        }

        private void AnnounceRestartCountdown(int seconds)
        {
            if (string.IsNullOrWhiteSpace(config?.DiscordWebhookUrl))
                return;

            double now = DateTime.UtcNow.Ticks / (double)TimeSpan.TicksPerSecond;
            if (seconds == lastAnnouncedSeconds && now - lastAnnouncementTime < 10d)
                return;

            lastAnnouncedSeconds = seconds;
            lastAnnouncementTime = now;

            string durationRu = seconds % 60 == 0
                ? (seconds / 60 == 1 ? "1 минуту" : $"{seconds / 60} минут")
                : $"{seconds} секунд";
            string durationEn = seconds % 60 == 0
                ? $"{seconds / 60} minute{(seconds / 60 == 1 ? "" : "s")}"
                : $"{seconds} seconds";

            string message = $"🔔 **Перезапуск сервера через {durationRu}.**\n🔔 **Server restart in {durationEn}.**";
            string payload = JsonConvert.SerializeObject(new { content = message });
            var headers = new Dictionary<string, string>
            {
                ["Content-Type"] = "application/json"
            };

            webrequest.Enqueue(
                config.DiscordWebhookUrl,
                payload,
                (code, response) =>
                {
                    if (code < 200 || code >= 300)
                        PrintWarning($"Discord webhook returned HTTP {code}: {response}");
                },
                this,
                RequestMethod.POST,
                headers
            );
        }
    }
}
