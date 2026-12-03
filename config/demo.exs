# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

import Config

config :trento, TrentoWeb.Endpoint,
  check_origin: :conn,
  cache_static_manifest: "priv/static/cache_manifest.json",
  server: true

config :swoosh, local: false

config :wanda, Wanda.Executions.Server, facts_gathering_impl: Wanda.Executions.FactsGathering.Fake
config :wanda, Wanda.Executions.FakeGatheredFacts,
  demo_facts_config: "../wanda/priv/demo/fake_facts.yaml"

# Do not print debug messages in production
# config :logger, level: :info

config :trento, Oban,
  plugins: [
    {Trento.Infrastructure.Jobs.Plugins.Periodic,
     tasks: [
       heartbeat_fake: [
         every: :timer.seconds(5),
         mfa: {Trento.Heartbeats.Faker, :send_heartbeats, []}
       ]
     ]}
  ]

config :trento, Trento.Infrastructure.Prometheus,
  adapter: Trento.Infrastructure.Prometheus.MockPrometheusApi

config :trento, Trento.Charts,
  host_data_fetcher: Trento.Infrastructure.Prometheus.MockPrometheusApi

config :trento, Trento.Infrastructure.SoftwareUpdates.MockSmlm,
  relevant_patches_system_ids: [
    # 5870 matches to "vmhdbdev01.l15cqsinwnpu5gfyrf1r5l51fe.ax.internal.cloudapp.net" fqdn
    5870
  ]
