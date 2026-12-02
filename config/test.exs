# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

import Config

# Configure your database
#
# The MIX_TEST_PARTITION environment variable can be used
# to provide built-in test partitioning in CI environment.
# Run `mix help test` for more information.
config :trento, Trento.Repo,
  username: "postgres",
  password: "postgres",
  database: "trento_test#{System.get_env("MIX_TEST_PARTITION")}",
  hostname: "localhost",
  port: 5433,
  pool: Ecto.Adapters.SQL.Sandbox,
  queue_target: 200,
  queue_interval: 2000,
  pool_size: 20

config :wanda, Wanda.Repo,
  username: "postgres",
  password: "postgres",
  database: "wanda_test#{System.get_env("MIX_TEST_PARTITION")}",
  hostname: "localhost",
  port: 5433,
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: 10

# Do not start wanda AMQP publishers/consumers in web tests
config :wanda, children: [], token_authentication_enabled: false

config :trento, Trento.EventStore,
  username: "postgres",
  password: "postgres",
  database: "trento_eventstore_test#{System.get_env("MIX_TEST_PARTITION")}",
  hostname: "localhost",
  port: 5433,
  pool: Ecto.Adapters.SQL.Sandbox

# We don't run a server during test. If one is required,
# you can enable the server option below.
config :trento, TrentoWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: 4002],
  secret_key_base: "dN6epjGF+jdAdq1+q4cuJSMVwrwDMWUcakjB6ISxfFmvNziaOpBsJcCPaBaydJIk",
  server: false

# In test we don't send emails.
config :trento, Trento.Mailer, adapter: Swoosh.Adapters.Test

# Print only warnings and errors during test
config :logger, level: :warning

# Initialize plugs at runtime for faster test compilation
config :phoenix, :plug_init_mode, :runtime

# Disable open_api_spex cache to to enable testing of operations with runtime var usage
config :open_api_spex, :cache_adapter, OpenApiSpex.Plug.NoneCache

# This is passed to the frontend as the time after the last heartbeat
# to wait before displaying the deregistration button
config :trento, deregistration_debounce: :timer.seconds(5)

config :trento,
  api_key_authentication_enabled: false,
  jwt_authentication_enabled: false

amqp_connection =
  if System.get_env("USE_LOCAL_RABBIT_TLS") do
    "amqps://trento:trento@localhost:5671?certfile=container_fixtures/rabbitmq/certs/client_web.trento.local_certificate.pem&keyfile=container_fixtures/rabbitmq/certs/client_web.trento.local_key.pem&verify=verify_peer&cacertfile=container_fixtures/rabbitmq/certs/ca_certificate.pem"
  else
    "amqp://trento:trento@localhost:5673"
  end

config :trento, Trento.Infrastructure.Messaging.Adapter.AMQP,
  checks: [
    consumer: [
      queue: "trento.test.checks.results",
      exchange: "trento.test.checks",
      routing_key: "results",
      prefetch_count: "10",
      connection: amqp_connection,
      queue_options: [
        durable: false,
        auto_delete: true
      ],
      deadletter_queue_options: [
        durable: false,
        auto_delete: true
      ]
    ],
    publisher: [
      exchange: "trento.test.checks",
      connection: amqp_connection
    ],
    processor: GenRMQ.Processor.Mock
  ],
  operations: [
    consumer: [
      queue: "trento.test.operations.results",
      exchange: "trento.test.operations",
      routing_key: "results",
      prefetch_count: "10",
      connection: amqp_connection,
      queue_options: [
        durable: false,
        auto_delete: true
      ],
      deadletter_queue_options: [
        durable: false,
        auto_delete: true
      ]
    ],
    publisher: [
      exchange: "trento.test.operations",
      connection: amqp_connection
    ],
    processor: GenRMQ.Processor.Mock
  ],
  catalog: [
    consumer: [
      queue: "trento.test.catalog.checks_customization",
      exchange: "trento.test.catalog",
      routing_key: "customizations",
      prefetch_count: "10",
      connection: amqp_connection,
      queue_options: [
        durable: false,
        auto_delete: true
      ],
      deadletter_queue_options: [
        durable: false,
        auto_delete: true
      ]
    ],
    processor: GenRMQ.Processor.Mock
  ],
  discoveries: [
    publisher: [
      exchange: "trento.test.discoveries",
      connection: amqp_connection
    ]
  ]

config :trento, Oban, testing: :manual

config :trento, Trento.Infrastructure.Commanded.EventHandlers.StreamRollUpEventHandler,
  max_stream_version: 10

config :joken,
  access_token_signer: "s2ZdE+3+ke1USHEJ5O45KT364KiXPYaB9cJPdH3p60t8yT0nkLexLBNw8TFSzC7k",
  refresh_token_signer: "L0wvcZh3ACQpibVhV/nh5jd/NaZWL4ijZxTxGJMGpacuXIBc4In3YCwXeVM98ygp"

config :trento, Trento.Infrastructure.SoftwareUpdates.MockSmlm,
  relevant_patches_system_ids: [
    # 448 matches to "test" fqdn
    448
  ]

config :trento, :activity_log, refresh_interval: 1

config :junit_formatter,
  report_file: "report_file_test_#{DateTime.now!("Etc/UTC")}.xml",
  report_dir: "/tmp",
  print_report_file: true,
  prepend_project_name?: true,
  include_filename?: true

config :trento,
       :flaky_tests_detection,
       enabled?: System.get_env("WRITE_JUNIT") == "1"

config :trento, :ai,
  # Avoid the live Wanda fetch during tests. Individual tests opt in by
  # overriding :tool_sources via ApplicationConfigLoader.Mock.
  tool_sources: [TrentoWeb.AI.ControllerToolSource],
  providers: [
    provider1: [
      models: [
        "model1"
      ]
    ],
    provider2: [
      models: [
        "model1",
        "model3"
      ]
    ]
  ]
