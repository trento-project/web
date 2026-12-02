# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.MixProject do
  use Mix.Project

  @source_url "https://github.com/trento-project/web"

  def project do
    [
      app: :trento,
      description:
        "Easing your life in administering SAP applications. Trento is an open-source web application, built by SUSE, to enhance day-2 operations of SAP workloads. It can be used to proactively prevent infrastructural issues by diagnosing common issues, validate systems configuration against best practices, and remove toil from routine OS tasks on mission-critical systems.",
      version: get_version(),
      elixirc_paths: elixirc_paths(Mix.env()),
      elixirc_options: [infer_signatures: false],
      compilers: Mix.compilers(),
      start_permanent: Mix.env() == :prod,
      aliases: aliases(),
      deps: deps(),
      name: "Trento Web",
      docs: docs(),
      test_coverage: [tool: ExCoveralls],
      dialyzer: [
        plt_add_apps: [:ex_unit, :mix, :llm_db]
        # check_plt: true,
        # ignore_warnings: "dialyzer_ignore.exs"
      ],
      releases: [
        trento: [
          applications: [llm_db: :load]
        ]
      ]
    ]
  end

  def cli do
    [preferred_envs: [coveralls: :test, "coveralls.github": :test]]
  end

  # Configuration for the OTP application.
  #
  # Type `mix help compile.app` for more information.
  def application do
    [
      mod: {Trento.Application, []},
      extra_applications: [:logger, :runtime_tools]
    ]
  end

  # Specifies which paths to compile per environment.
  defp elixirc_paths(:test),
    do: [
      "lib",
      "test/support"
    ]

  defp elixirc_paths(_), do: ["lib"]

  # Specifies your project dependencies.
  #
  # Type `mix help deps` for examples and options.
  defp deps do
    [
      {:llm_db, "~> 2026.7", runtime: false},
      {:sagents, "~> 0.16.1"},
      # fork carrying the streamed Gemini tool call status fix https://github.com/brainlid/langchain/pull/671
      {:langchain,
       github: "nelsonkopliku/langchain",
       ref: "cf2b8be9dd89c8dfe1fbef938c488fe599fb3f7c",
       override: true},
      # used for the event  envelopes
      {:ag_ui_ex, "~> 0.1.0"},
      {:cachex, "~> 4.1"},
      {:commanded, "~> 1.4"},
      {:commanded_ecto_projections, "~> 1.4"},
      {:commanded_eventstore_adapter, "~> 1.4"},
      {:cloak, "~> 1.1.2"},
      {:cloak_ecto, "~> 1.3.0"},
      {:credo, "~> 1.7", only: [:dev, :test], runtime: false},
      {:dialyxir, "~> 1.4.7", only: [:dev, :test], runtime: false},
      {:ecto_sql, "~> 3.14"},
      {:esbuild, "~> 0.2", runtime: Mix.env() == :dev},
      {:eventstore, "~> 1.4"},
      # {:eventstore_dashboard, github: "commanded/eventstore-dashboard"},
      {:ex_doc, "~> 0.29", only: [:dev, :test], runtime: false},
      {:ex_machina, "~> 2.8.0", only: :test},
      {:excoveralls, "~> 0.10", only: :test},
      {:faker, "~> 0.17", only: [:dev, :test]},
      {:flop, "~> 0.29.0"},
      {:floki, ">= 0.36.2", only: :test},
      {:gettext, "~> 0.26"},
      {:gen_smtp, "~> 1.3.0"},
      {:gen_rmq, github: "trento-project/trnt_gen_rmq", ref: "v5.0.1"},
      {:hackney, "~> 4.0", override: true},
      {:httpoison, "~> 3.0", override: true},
      {:jason, "~> 1.4"},
      {:junit_formatter, "~> 3.4", only: [:test]},
      {:mox, "~> 1.0", only: :test},
      {:nimble_parsec, "~> 1.4"},
      {:oban, "~> 2.24"},
      {:open_api_spex, "~> 3.21"},
      {:pegasus, "~> 1.0.0"},
      {:phoenix, "~> 1.7.23"},
      {:phoenix_ecto, "~> 4.5"},
      {:phoenix_html, "~> 4.1"},
      {:phoenix_live_dashboard, "~> 0.8.7"},
      {:phoenix_live_reload, "~> 1.7.0", only: [:dev, :wanda]},
      {:phoenix_live_view, "~> 1.2.9"},
      {:plug_cowboy, "~> 2.5"},
      {:postgrex, ">= 0.0.0"},
      {:pow, "~> 1.0.39"},
      {:process_tree, "~> 0.3.0", only: [:dev, :test]},
      {:swoosh, "~> 1.24"},
      {:telemetry_metrics, "~> 1.0"},
      {:telemetry_poller, "~> 1.0"},
      {:timex, "~> 4.0.0"},
      {:tzdata, "~> 1.2.1"},
      # TODO: PoC wanda embedding, use the merged contracts instead of the local ones.
      # Uncomment the git dependency, set the new ref and remove the path one.
      {:trento_contracts, path: "../contracts/elixir", override: true},
      # {:trento_contracts,
      #  github: "trento-project/contracts",
      #  ref: "6c64b180d0c1e4c97655a5043d714e5661c7fafc",
      #  sparse: "elixir",
      #  override: true},
      {:unplug, "~> 1.1.0"},
      {:proper_case, "~> 1.3.1"},
      {:polymorphic_embed, "~> 5.0"},
      {:joken, "~> 2.7.0"},
      {:ecto, "~> 3.14"},
      # https://github.com/deadtrickster/ssl_verify_fun.erl/pull/27
      {:ssl_verify_fun, "~> 1.1", manager: :rebar3, override: true},
      {:parallel_stream, "~> 1.1.0"},
      {:x509, "~> 0.9.0"},
      {:argon2_elixir, "~> 4.0"},
      {:ecto_commons, "~> 0.3.4"},
      {:bodyguard, "~> 2.4"},
      {:nimble_totp, "~> 1.0"},
      {:phoenix_html_helpers, "~> 1.0"},
      {:pow_assent, "~> 0.4.18"},
      # pow_assent 0.4.18 still requires assent ~> 0.2.8
      {:assent, "~> 0.3.2", override: true},
      {:samly, "~> 1.0"},
      # see: https://github.com/pma/amqp/issues/231#issuecomment-2445049446
      {:ranch, "~> 2.4.0", override: true},
      # PoC: wanda embedded as a dependency
      {:wanda, path: "../wanda"}
    ]
  end

  # Aliases are shortcuts or tasks specific to the current project.
  # For example, to install project dependencies and perform other setup tasks, run:
  #
  #     $ mix setup
  #
  # See the documentation for `Mix` for more info on aliases.
  defp aliases do
    [
      start: [
        "deps.get",
        "ecto.create",
        "ecto.migrate",
        "event_store.setup",
        "phx.server"
      ],
      setup: ["deps.get", "event_store.setup", "ecto.setup"],
      "ecto.setup": ["ecto.create", "ecto.migrate", "run priv/repo/seeds.exs"],
      "ecto.reset": ["ecto.drop", "ecto.setup"],
      "event_store.setup": ["event_store.create", "event_store.init"],
      "event_store.reset": ["event_store.drop", "event_store.setup"],
      test: [
        "ecto.create --quiet",
        "ecto.migrate --quiet",
        "event_store.create --quiet",
        "event_store.init --quiet",
        "test"
      ],
      "coveralls.github": [
        "ecto.create --quiet",
        "ecto.migrate --quiet",
        "event_store.create --quiet",
        "event_store.init --quiet",
        "coveralls.github"
      ],
      "assets.deploy": [
        "cmd --cd assets npm run tailwind:build",
        "cmd --cd assets npm run build",
        "phx.digest"
      ]
    ]
  end

  defp docs do
    [
      main: "api-reference",
      logo: "priv/static/images/trento.svg",
      extra_section: "Info",
      extras: extras(),
      source_url: @source_url,
      groups_for_modules: [
        Clusters: [~r/Trento.Clusters.*/],
        Hosts: [~r/Trento.Hosts.*/],
        SapSystems: [~r/Trento.SapSystems.*/],
        Discovery: [~r/Trento.Discovery.*/],
        Enums: [~r/Trento.Enums.*/],
        Services: [~r/Trento.Services.*/],
        "Event handlers": [~r/Trento.*EventHandler$/],
        Infrastructure: [~r/Trento.Infrastructure.*/],
        Support: [~r/Trento.Support.*/],
        Web: [~r/TrentoWeb.*/],
        "Legacy events": [~r/Trento.Domain.Events.*/]
      ],
      nest_modules_by_prefix: [
        Trento.Clusters,
        Trento.Clusters.Commands,
        Trento.Clusters.Enums,
        Trento.Clusters.Events,
        Trento.Clusters.Projections,
        Trento.Clusters.ValueObjects,
        Trento.Hosts,
        Trento.Hosts.Commands,
        Trento.Hosts.Events,
        Trento.Hosts.Projections,
        Trento.Hosts.ValueObjects,
        Trento.SapSystems,
        Trento.SapSystems.Commands,
        Trento.SapSystems.Enums,
        Trento.SapSystems.Events,
        Trento.SapSystems.Projections,
        Trento.SapSystems.Services,
        Trento.Infrastructure.Checks,
        Trento.Discovery.Payloads,
        Trento.Discovery.Policies,
        Trento.Domain.Events
      ]
    ]
  end

  def extras() do
    [
      "CHANGELOG.md"
    ]
  end

  defp get_version do
    case System.get_env("VERSION", "") do
      "" -> get_version_from_file()
      version -> version
    end
  end

  # Dependabot's hex file fetcher only pulls mix.exs, mix.lock, subapp mixfiles and paths
  # referenced by Code.eval_file/Code.require_file.
  # get_version_from_file/0 reads VERSION, so the reference below is what makes Dependabot fetch it.
  # Do not delete.
  #
  # Code.eval_file("VERSION")
  defp get_version_from_file do
    __DIR__ |> Path.join("VERSION") |> File.read!() |> String.trim()
  end
end
