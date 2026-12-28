using System;

namespace Oxide.Plugins
{
    [Info("RustyLubScheduledRestart", "Rusty.Lub", "1.1.0")]
    [Description("Sends the scheduled 'restart 10' command once per day at 17:50 Moscow time.")]
    public class RustyLubScheduledRestart : RustPlugin
    {
        private const int UtcOffsetHours = 3;
        private const int RestartRequestHour = 17;
        private const int RestartRequestMinute = 50;

        private Timer scheduleTimer;
        private string lastRequestDate;

        private void OnServerInitialized()
        {
            scheduleTimer = timer.Every(5f, CheckSchedule);
            Puts("Scheduled restart request armed for 17:50 Moscow time.");
            CheckSchedule();
        }

        private void Unload()
        {
            scheduleTimer?.Destroy();
            scheduleTimer = null;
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

            Puts("Sending scheduled command: restart 10");
            ConsoleSystem.Run(ConsoleSystem.Option.Server.Quiet(), "restart 10");
        }
    }
}
