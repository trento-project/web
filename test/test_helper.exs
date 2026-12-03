# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

Mox.defmock(Trento.Commanded.Mock, for: [Commanded.Application, Trento.Commanded.Gen])

Application.put_env(:trento, Trento.Commanded, adapter: Trento.Commanded.Mock)

Mox.defmock(Trento.Infrastructure.Prometheus.Mock, for: Trento.Infrastructure.Prometheus.Gen)

Application.put_env(:trento, Trento.Infrastructure.Prometheus,
  adapter: Trento.Infrastructure.Prometheus.Mock
)

Mox.defmock(Trento.Support.HttpClient.Mock, for: Trento.Support.HttpClient)

Mox.defmock(Trento.Infrastructure.SoftwareUpdates.Smlm.HttpExecutor.Mock,
  for: Trento.Infrastructure.SoftwareUpdates.Smlm.HttpExecutor
)

Application.put_env(:trento, Trento.Infrastructure.SoftwareUpdates.SmlmApi,
  executor: Trento.Infrastructure.SoftwareUpdates.Smlm.HttpExecutor.Mock
)

Mox.defmock(Trento.SoftwareUpdates.Discovery.Mock, for: Trento.SoftwareUpdates.Discovery.Gen)

Application.put_env(:trento, Trento.SoftwareUpdates.Discovery,
  adapter: Trento.SoftwareUpdates.Discovery.Mock
)

Mox.defmock(Trento.Infrastructure.SoftwareUpdates.Auth.Mock,
  for: Trento.Infrastructure.SoftwareUpdates.Auth.Gen
)

Application.put_env(:trento, :correlations, Trento.ActivityLog.Correlations.TestCorrelations)

Application.put_env(:trento, Trento.Infrastructure.SoftwareUpdates.Smlm,
  auth: Trento.Infrastructure.SoftwareUpdates.Auth.Mock
)

Mox.defmock(Trento.Infrastructure.Messaging.Adapter.Mock,
  for: Trento.Infrastructure.Messaging.Adapter.Gen
)

Application.put_env(
  :trento,
  Trento.Infrastructure.Messaging,
  adapter: Trento.Infrastructure.Messaging.Adapter.Mock
)

Mox.defmock(Trento.Infrastructure.ComponentVersions.Mock,
  for: Trento.Infrastructure.ComponentVersions.Gen
)

Application.put_env(:trento, :component_versions,
  adapter: Trento.Infrastructure.ComponentVersions.Mock
)

Mox.defmock(GenRMQ.Processor.Mock, for: GenRMQ.Processor)

Mox.defmock(Trento.Support.DateService.Mock, for: Trento.Support.DateService)

Mox.defmock(Joken.CurrentTime.Mock, for: Joken.CurrentTime)
Application.put_env(:joken, :current_time_adapter, Joken.CurrentTime.Mock)

Mox.defmock(Trento.AI.ApplicationConfigLoader.Mock,
  for: Trento.AI.ApplicationConfigLoader
)

Mox.defmock(Trento.AI.Agent.Server.Mock,
  for: Trento.AI.Agent.Server
)

Mox.defmock(Trento.AI.Agent.Supervisor.Mock,
  for: Trento.AI.Agent.Supervisor
)

# Deliberately NOT wired into `test_ai_config` below — the real
# `PubSubConfigurationEvents` stays the default so the config-events tests keep
# their real PubSub round-trips.
# Override in tests that need failure
Mox.defmock(Trento.AI.Configurations.Events.Mock,
  for: Trento.AI.Configurations.Events
)

# Also deliberately NOT wired into `test_ai_config` below.
# Integration tests opt in through `Trento.AI.AICase.fake_llm/1`
# to get a model that answers in process instead of over the network.
Mox.defmock(Trento.AI.LLMBuilder.Mock, for: Trento.AI.LLMBuilder)

default_ai_config = Application.get_env(:trento, :ai, [])

test_ai_config = [
  application_config_loader: Trento.AI.ApplicationConfigLoader.Mock,
  agent_server_adapter: Trento.AI.Agent.Server.Mock,
  agent_supervisor_adapter: Trento.AI.Agent.Supervisor.Mock,
  http_client: Trento.Support.HttpClient.Mock
]

Application.put_env(:trento, :ai, Keyword.merge(default_ai_config, test_ai_config))

Application.ensure_all_started(:ex_machina, :faker)

if Application.get_env(:trento, :flaky_tests_detection)[:enabled?] == true do
  ExUnit.configure(formatters: [JUnitFormatter, ExUnit.CLIFormatter])
end

# The TLS handshake tests run in their own CI job, on OTP 27.1.3 and on the dev
# OTP: mix test --only tls_handshake
ExUnit.start(capture_log: true, exclude: [:tls_handshake])
Ecto.Adapters.SQL.Sandbox.mode(Trento.Repo, :manual)
