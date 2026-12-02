# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :trento,
  # Wanda.Repo is listed so ecto mix tasks and releases also create/migrate wanda's database
  ecto_repos: [Trento.Repo, Wanda.Repo]

# Number of rows deleted per individual statement when pruning discovery
# events. Pruning is performed in batches so that, when a large backlog of
# historical events has to be pruned, no single DELETE statement runs long
# enough to exceed the default Ecto checkout timeout.
config :trento, prune_batch_size: 1_000

# Configures the endpoint
config :trento, TrentoWeb.Endpoint,
  url: [host: "localhost"],
  render_errors: [
    formats: [json: TrentoWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: Trento.PubSub,
  live_view: [signing_salt: "4tNZ+tm7"]

# Configures the mailer
#
# By default it uses the "Local" adapter which stores the emails
# locally. You can see the emails in your browser, at "/dev/mailbox".
#
# For production it's recommended to configure a different adapter
# at the `config/runtime.exs`.
config :trento, Trento.Mailer, adapter: Swoosh.Adapters.Local

# Swoosh API client is needed for adapters other than SMTP.
config :swoosh, :api_client, false

# Configure essential settings for alert notifications
config :trento, :alerting,
  enabled: nil,
  smtp_server: nil,
  smtp_port: nil,
  smtp_username: nil,
  smtp_password: nil,
  sender: nil,
  recipient: nil

# Global checks frequency set in the environment (CHECKS_INTERVAL), parsed in runtime.exs:
# nil when not set, :disabled, or a %Trento.Checks.Frequency{}.
# When set, it wins over the saved setting, which can not be changed.
config :trento, :checks_frequency, nil

# Configure esbuild (the version is required)
config :esbuild,
  version: "0.12.18",
  default: [
    args:
      ~w(js/app.js js/trento.jsx --bundle --target=es2016 --loader:.svg=dataurl --loader:.png=dataurl --outdir=../priv/static/assets --external:/fonts/* --external:/images/*),
    cd: Path.expand("../assets", __DIR__),
    env: %{"NODE_PATH" => Path.expand("../deps", __DIR__)}
  ]

# Configures Elixir's Logger
config :logger, :console,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id, :error]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# Redact sensitive parameters in phoenix logs
config :phoenix, :filter_parameters, ["password", "totp_code"]

config :trento, Trento.Commanded, adapter: Trento.Commanded

config :trento, Trento.Commanded,
  event_store: [
    adapter: Commanded.EventStore.Adapters.EventStore,
    event_store: Trento.EventStore
  ],
  pubsub: :local,
  registry: :local

config :trento, Trento.Infrastructure.Commanded.EventHandlers.StreamRollUpEventHandler,
  max_stream_version: 10_000

config :trento, Trento.EventStore,
  serializer: Trento.Support.JsonbSerializer,
  column_data_type: "jsonb",
  types: EventStore.PostgresTypes

config :trento, event_stores: [Trento.EventStore]

config :trento, :pow,
  user: Trento.Users.User,
  repo: Trento.Repo,
  users_context: Trento.Users,
  web_module: TrentoWeb,
  extensions: [PowPersistentSession],
  controller_callbacks: Pow.Extension.Phoenix.ControllerCallbacks

config :trento, :pow_assent, user_identities_context: Trento.UserIdentities

config :trento, :oidc, enabled: false
config :trento, :oauth2, enabled: false

config :trento, :saml,
  enabled: false,
  user_profile_attributes: %{
    username_field: "username",
    email_field: "email",
    first_name_field: "firstName",
    last_name_field: "lastName"
  }

# Agent heartbeat interval. Overridable at runtime via HOST_HEARTBEAT_INTERVAL (in seconds)
# and HOST_HEARTBEAT_ALLOWED_MISSED env variables. See runtime.exs for details.
config :trento, Trento.Heartbeats,
  interval: :timer.seconds(5),
  tolerance: :timer.seconds(1),
  allowed_missed_heartbeats: 0

# This is passed to the frontend as the time after the last heartbeat
# to wait before displaying the deregistration button
config :trento, deregistration_debounce: :timer.seconds(0)

config :trento, Oban,
  repo: Trento.Repo,
  queues: [default: 10],
  pruner: [max_age: {7, :days}],
  lifeline: [rescue_after: {30, :minutes}],
  # Periodic jobs, keyed by name so that runtime.exs overrides a single entry. See
  # Trento.Infrastructure.Jobs.
  cron: [
    crontab: [
      # Run every minute, requesting the checks executions that are due
      clusters_checks_execution:
        {"* * * * *", Trento.Infrastructure.Jobs.ClustersChecksExecutionJob},
      hosts_checks_execution: {"* * * * *", Trento.Infrastructure.Jobs.HostsChecksExecutionJob},
      # Runs every 12 hours. At 00:00 and 12:00
      software_updates_discovery:
        {"0 */12 * * *", Trento.Infrastructure.Jobs.SoftwareUpdatesDiscoveryJob},
      api_key_expiration_alert: {"@daily", Trento.Infrastructure.Jobs.ApiKeyExpirationAlertJob},
      activity_log_cleaning: {"@daily", Trento.Infrastructure.Jobs.ActivityLogCleaningJob},
      checks_execution_requests_cleaning:
        {"@daily", Trento.Infrastructure.Jobs.ChecksExecutionRequestsCleaningJob},
      # Runs every day at 00:00, deleting the events older than 10 days
      discovery_events_pruning:
        {"0 0 * * *", Trento.Infrastructure.Jobs.DiscoveryEventsPruningJob,
         args: %{older_than: 10}}
    ]
  ],
  # Periodic tasks under one minute, which Oban cron does not support
  plugins: [
    {Trento.Infrastructure.Jobs.Plugins.Periodic,
     tasks: [
       heartbeat_check: [
         every: :timer.seconds(10),
         mfa: {Trento.Heartbeats, :dispatch_heartbeat_failed_commands, []}
       ]
     ]}
  ]

config :trento, Trento.Infrastructure.Messaging,
  adapter: Trento.Infrastructure.Messaging.Adapter.AMQP

config :trento, Trento.Infrastructure.Messaging.Adapter.AMQP,
  checks: [
    consumer: [
      queue: "trento.checks.results",
      exchange: "trento.checks",
      routing_key: "results",
      prefetch_count: "10",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    publisher: [
      exchange: "trento.checks",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    processor: Trento.Infrastructure.Checks.AMQP.Processor
  ],
  operations: [
    consumer: [
      queue: "trento.operations.results",
      exchange: "trento.operations",
      routing_key: "results",
      prefetch_count: "10",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    publisher: [
      exchange: "trento.operations",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    processor: Trento.Infrastructure.Operations.AMQP.Processor
  ],
  catalog: [
    consumer: [
      queue: "trento.catalog.checks_customization",
      exchange: "trento.catalog",
      routing_key: "customizations",
      prefetch_count: "10",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    processor: Trento.Infrastructure.Catalog.AMQP.Processor
  ],
  discoveries: [
    publisher: [
      exchange: "trento.discoveries",
      connection: "amqp://guest:guest@localhost:5672"
    ]
  ]

config :trento, :component_versions, adapter: Trento.Infrastructure.ComponentVersions
config :trento, Trento.Infrastructure.ComponentVersions, http_client: Trento.Support.HttpClient

config :trento, Trento.Infrastructure.Prometheus,
  adapter: Trento.Infrastructure.Prometheus.PrometheusApi

config :trento, Trento.Infrastructure.Prometheus.PrometheusApi,
  url: "http://localhost:9090",
  http_client: Trento.Support.HttpClient

config :trento, Trento.Charts,
  enabled: true,
  host_data_fetcher: Trento.Infrastructure.Prometheus.PrometheusApi

config :trento,
  uuid_namespace: "fb92284e-aa5e-47f6-a883-bf9469e7a0dc"

config :trento, :jwt_authentication,
  issuer: "https://github.com/trento-project/web",
  app_audience: "trento_app",
  api_key_audience: "trento_api_key",
  # Seconds, 3 minutes
  access_token_expiration: 180,
  # Seconds, 6 hours
  refresh_token_expiration: 21600

config :trento,
  api_key_authentication_enabled: true,
  jwt_authentication_enabled: true,
  operations_enabled: true,
  oas_server_url: nil

config :trento, :analytics,
  enabled: true,
  gtm_id: System.get_env("GTM_ID", ""),
  installation_method: System.get_env("INSTALLATION_METHOD", "dev")

config :trento, Trento.Vault,
  ciphers: [
    default: {
      Cloak.Ciphers.AES.GCM,
      tag: "AES.GCM.V1",
      key: Base.decode64!("daiZrktNorNeytJ1On7+OHk0eA/yZFBucZ/+gBv5bDU="),
      iv_length: 12
    }
  ]

config :trento, Trento.SoftwareUpdates.Discovery,
  adapter: Trento.Infrastructure.SoftwareUpdates.MockSmlm

config :trento, Trento.Infrastructure.SoftwareUpdates.Smlm,
  auth: Trento.Infrastructure.SoftwareUpdates.Auth.SmlmAuth

config :trento, Trento.Infrastructure.SoftwareUpdates.SmlmApi,
  executor: Trento.Infrastructure.SoftwareUpdates.Smlm.HttpExecutor

config :trento, Trento.Infrastructure.SoftwareUpdates.Smlm.HttpExecutor,
  http_client: Trento.Support.HttpClient

config :bodyguard,
  # The second element of the {:error, reason} tuple returned on auth failure
  default_error: :forbidden

config :flop, repo: Trento.Repo

config :trento,
  admin_user: "admin"

config :trento, :activity_log, refresh_interval: 60_000

config :trento, Trento.Repo, types: Trento.Postgrex.Types

config :trento, correlations: Trento.ActivityLog.Correlations.UnscopedCorrelations

config :trento, :ai,
  enabled: true,
  base_system_prompt: "priv/ai/BASE_SYSTEM_PROMPT.md",
  agent_server_adapter: Trento.Infrastructure.AI.SagentsAgentServer,
  agent_supervisor_adapter: Trento.Infrastructure.AI.SagentsDynamicSupervisor,
  ai_configuration_events_adapter: Trento.Infrastructure.AI.PubSubConfigurationEvents,
  llm_builder_adapter: Trento.AI.LLMBuilder,
  tool_sources: [
    TrentoWeb.AI.ControllerToolSource,
    {Trento.AI.RemoteOpenApiToolSource,
     name: :wanda, spec_url: "http://localhost:4001/api/all/openapi"}
  ],
  http_client: Trento.Support.HttpClient

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
# Wanda (checks engine and operations) embedded as a dependency.
# The wanda endpoint is not started, its router is mounted in TrentoWeb.Endpoint.
config :wanda,
  ecto_repos: [Wanda.Repo],
  endpoint_enabled: false,
  token_authentication_enabled: true,
  operations_enabled: true,
  date_service: Wanda.Support.DateService,
  oas_server_url: nil

config :wanda, Wanda.Messaging.Publisher, adapter: Wanda.Messaging.Adapters.AMQP

config :wanda,
  children: [
    Wanda.Executions.Messaging.Publisher,
    Wanda.Executions.Messaging.Consumer,
    Wanda.Operations.Messaging.Publisher,
    Wanda.Operations.Messaging.Consumer,
    Wanda.Catalog.Messaging.Publisher
  ]

config :wanda, :messaging, adapter: Wanda.Messaging.Adapters.AMQP

config :wanda, Wanda.Messaging.Adapters.AMQP,
  checks: [
    consumer: [
      queue: "trento.checks.executions",
      exchange: "trento.checks",
      routing_key: "executions",
      prefetch_count: "10",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    publisher: [
      exchange: "trento.checks",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    processor: Wanda.Messaging.Adapters.AMQP.Processor
  ],
  operations: [
    consumer: [
      queue: "trento.operations.requests",
      exchange: "trento.operations",
      routing_key: "requests",
      prefetch_count: "10",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    publisher: [
      exchange: "trento.operations",
      connection: "amqp://guest:guest@localhost:5672"
    ],
    processor: Wanda.Messaging.Adapters.AMQP.Processor
  ],
  catalog: [
    publisher: [
      exchange: "trento.catalog",
      connection: "amqp://guest:guest@localhost:5672"
    ]
  ]

config :wanda, Wanda.Catalog, catalog_paths: ["../wanda/priv/catalog"]

config :wanda, Wanda.Policy,
  execution_server_impl: Wanda.Executions.Server,
  operation_server_impl: Wanda.Operations.Server

config :wanda, Wanda.Executions.Server, facts_gathering_impl: Wanda.Executions.FactsGathering.AMQP

config :wanda, auth_client: TrentoWeb.Auth.WandaAuthClient

config :wanda, WandaWeb.Endpoint,
  url: [host: "localhost"],
  render_errors: [formats: [json: WandaWeb.ErrorJSON], layout: false]

# Build the rhai NIF from source, as wanda does
config :rustler_precompiled, :force_build, rhai_rustler: true

import_config "#{config_env()}.exs"
