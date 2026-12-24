using System;
using System.Collections.Generic;
using Newtonsoft.Json;
using Oxide.Core;
using Oxide.Core.Libraries;

namespace Oxide.Plugins
{
    [Info("RustyLubCreatorCodes", "Rusty.Lub", "1.0.0")]
    [Description("Allows Rust players to select one Rusty.Lub creator code and records the selection centrally.")]
    public class RustyLubCreatorCodes : RustPlugin
    {
        private const string DefaultApiBaseUrl = "https://rustylub-auth.onrender.com";
        private const string DefaultSecret = "SET_THE_SAME_RANDOM_SECRET_AS_CARBON_SYNC_SECRET";
        private const float RequestTimeoutSeconds = 15f;
        private const float PlayerCooldownSeconds = 5f;

        private PluginConfig _config;
        private Timer _refreshTimer;
        private bool _refreshing;
        private bool _started;
        private readonly Dictionary<string, CreatorCode> _codes =
            new Dictionary<string, CreatorCode>(StringComparer.OrdinalIgnoreCase);
        private readonly HashSet<string> _registeredCommands =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<ulong, DateTime> _playerCooldowns = new Dictionary<ulong, DateTime>();

        private class PluginConfig
        {
            [JsonProperty("API base URL")]
            public string ApiBaseUrl = DefaultApiBaseUrl;

            [JsonProperty("Shared secret (must match CARBON_SYNC_SECRET on the backend)")]
            public string SharedSecret = DefaultSecret;

            [JsonProperty("Refresh active codes interval seconds")]
            public float RefreshIntervalSeconds = 60f;
        }

        private class CodeListResponse
        {
            public List<CreatorCode> codes;
        }

        private class CreatorCode
        {
            public string code;
            public string authorName;
            public string authorType;
        }

        private class ActivationResponse
        {
            public string status;
            public string authorName;
            public string authorType;
        }

        protected override void LoadDefaultConfig()
        {
            _config = new PluginConfig();
            SaveConfig();
        }

        protected override void LoadConfig()
        {
            base.LoadConfig();
            try
            {
                _config = Config.ReadObject<PluginConfig>();
            }
            catch (Exception ex)
            {
                PrintError("Creator Codes config could not be read: " + ex.Message);
                _config = new PluginConfig();
            }

            if (_config == null) _config = new PluginConfig();
            if (string.IsNullOrWhiteSpace(_config.ApiBaseUrl)) _config.ApiBaseUrl = DefaultApiBaseUrl;
            if (_config.RefreshIntervalSeconds < 15f || _config.RefreshIntervalSeconds > 600f)
                _config.RefreshIntervalSeconds = 60f;
            SaveConfig();
        }

        protected override void SaveConfig()
        {
            Config.WriteObject(_config, true);
        }

        private void Init()
        {
            StartSync();
        }

        private void OnServerInitialized()
        {
            StartSync();
        }

        private void StartSync()
        {
            if (_started) return;
            if (!IsConfigured())
            {
                PrintError("Creator Codes are disabled. Set a valid HTTPS API URL and the same 32+ character CARBON_SYNC_SECRET used by the backend.");
                return;
            }

            _started = true;
            timer.Once(2f, RefreshCreatorCodes);
            _refreshTimer = timer.Every(_config.RefreshIntervalSeconds, RefreshCreatorCodes);
            Puts("RustyLubCreatorCodes loaded. Active creator codes are stored and validated by the Rusty.Lub backend.");
        }

        private void Unload()
        {
            if (_refreshTimer != null) _refreshTimer.Destroy();
            _refreshTimer = null;

            foreach (string code in new List<string>(_registeredCommands))
                cmd.RemoveChatCommand(code.ToLowerInvariant(), this);

            _registeredCommands.Clear();
            _codes.Clear();
            _playerCooldowns.Clear();
        }

        private bool IsConfigured()
        {
            return _config != null &&
                !string.IsNullOrWhiteSpace(_config.ApiBaseUrl) &&
                _config.ApiBaseUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                _config.ApiBaseUrl.IndexOfAny(new[] { '\r', '\n' }) < 0 &&
                !string.IsNullOrWhiteSpace(_config.SharedSecret) &&
                _config.SharedSecret.Length >= 32 &&
                !_config.SharedSecret.StartsWith("SET_", StringComparison.Ordinal);
        }

        private Dictionary<string, string> AuthHeaders()
        {
            return new Dictionary<string, string>
            {
                ["Authorization"] = "Bearer " + _config.SharedSecret,
                ["Content-Type"] = "application/json"
            };
        }

        private bool IsValidCode(string code)
        {
            if (string.IsNullOrEmpty(code) || code.Length < 2 || code.Length > 24) return false;
            foreach (char character in code)
            {
                if (!((character >= 'A' && character <= 'Z') ||
                      (character >= '0' && character <= '9') || character == '_'))
                    return false;
            }
            return true;
        }

        private string SafeAuthorName(string value)
        {
            if (string.IsNullOrEmpty(value)) return "автора";
            string safe = value.Replace("<", "").Replace(">", "").Replace("\r", "").Replace("\n", "").Trim();
            if (safe.Length > 64) safe = safe.Substring(0, 64);
            return string.IsNullOrEmpty(safe) ? "автора" : safe;
        }

        private void RefreshCreatorCodes()
        {
            if (_refreshing || !IsConfigured()) return;
            _refreshing = true;
            string url = _config.ApiBaseUrl.TrimEnd('/') + "/internal/carbon/creator-codes";
            webrequest.Enqueue(url, null, (statusCode, response) =>
            {
                _refreshing = false;
                if (statusCode != 200 || string.IsNullOrEmpty(response))
                {
                    PrintWarning("Creator Codes refresh failed: HTTP " + statusCode + ". Existing commands remain registered, but every activation is still checked by the backend.");
                    return;
                }

                try
                {
                    CodeListResponse payload = JsonConvert.DeserializeObject<CodeListResponse>(response);
                    if (payload == null || payload.codes == null)
                        throw new Exception("Backend returned an incomplete creator code list.");

                    Dictionary<string, CreatorCode> next = new Dictionary<string, CreatorCode>(StringComparer.OrdinalIgnoreCase);
                    foreach (CreatorCode item in payload.codes)
                    {
                        if (item == null || !IsValidCode(item.code)) continue;
                        item.code = item.code.ToUpperInvariant();
                        item.authorName = SafeAuthorName(item.authorName);
                        next[item.code] = item;
                    }

                    foreach (string oldCode in new List<string>(_registeredCommands))
                    {
                        if (next.ContainsKey(oldCode)) continue;
                        cmd.RemoveChatCommand(oldCode.ToLowerInvariant(), this);
                        _registeredCommands.Remove(oldCode);
                    }

                    foreach (KeyValuePair<string, CreatorCode> entry in next)
                    {
                        if (_registeredCommands.Add(entry.Key))
                            cmd.AddChatCommand(entry.Key.ToLowerInvariant(), this, nameof(HandleCreatorCode));
                    }

                    _codes.Clear();
                    foreach (KeyValuePair<string, CreatorCode> entry in next)
                        _codes[entry.Key] = entry.Value;

                    Puts("Creator Codes synchronized: " + _codes.Count + " active command(s).");
                }
                catch (Exception ex)
                {
                    PrintError("Creator Codes response could not be processed: " + ex.Message);
                }
            }, this, RequestMethod.GET, AuthHeaders(), RequestTimeoutSeconds);
        }

        private void HandleCreatorCode(BasePlayer player, string command, string[] args)
        {
            if (player == null || !player.IsConnected) return;
            string code = (command ?? "").Trim().ToUpperInvariant();
            if (!IsValidCode(code)) return;

            DateTime now = DateTime.UtcNow;
            DateTime nextAllowed;
            if (_playerCooldowns.TryGetValue(player.userID, out nextAllowed) && nextAllowed > now)
            {
                SendReply(player, "Подождите немного перед следующей попыткой.");
                return;
            }
            _playerCooldowns[player.userID] = now.AddSeconds(PlayerCooldownSeconds);

            if (!_codes.ContainsKey(code))
            {
                SendReply(player, "Этот код автора больше не активен.");
                return;
            }

            Dictionary<string, object> payload = new Dictionary<string, object>
            {
                ["code"] = code,
                ["steamId64"] = player.UserIDString,
                ["playerName"] = player.displayName ?? "Unknown player"
            };
            string body = JsonConvert.SerializeObject(payload);
            string url = _config.ApiBaseUrl.TrimEnd('/') + "/internal/carbon/creator-codes/activate";

            webrequest.Enqueue(url, body, (statusCode, response) =>
            {
                if (player == null || !player.IsConnected) return;

                if (statusCode != 200 || string.IsNullOrEmpty(response))
                {
                    SendReply(player, "Не удалось проверить код автора. Попробуйте позже.");
                    return;
                }

                try
                {
                    ActivationResponse result = JsonConvert.DeserializeObject<ActivationResponse>(response);
                    if (result == null || string.IsNullOrEmpty(result.status))
                        throw new Exception("Backend returned an incomplete activation response.");

                    if (result.status == "activated")
                    {
                        SendReply(player, "<color=#e34125>Rusty.Lub</color>: Спасибо за поддержку автора <color=#f0c674>" +
                            SafeAuthorName(result.authorName) + "</color>! Ваш выбор сохранён.");
                    }
                    else if (result.status == "already_activated" || result.status == "already_activated_same_code")
                    {
                        SendReply(player, "Вы уже выбрали автора. Повторно активировать другой код нельзя.");
                    }
                    else if (result.status == "code_inactive")
                    {
                        SendReply(player, "Этот код автора отключён и больше не принимает активации.");
                    }
                    else if (result.status == "code_not_found")
                    {
                        SendReply(player, "Код автора не найден. Проверьте написание команды.");
                    }
                    else
                    {
                        SendReply(player, "Не удалось активировать код автора. Попробуйте позже.");
                    }
                }
                catch (Exception ex)
                {
                    PrintWarning("Creator code activation response could not be processed: " + ex.Message);
                    SendReply(player, "Не удалось обработать ответ сервера. Попробуйте позже.");
                }
            }, this, RequestMethod.POST, AuthHeaders(), RequestTimeoutSeconds);
        }
    }
}
