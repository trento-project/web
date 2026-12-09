# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Clusters.Services.HealthServiceTest do
  @moduledoc false

  use ExUnit.Case

  import Trento.Factory

  alias Trento.Clusters.Services.HealthService, as: ClusterHealthService
  alias Trento.Support.HealthValueDetails

  describe "filter_participating_health_details/1" do
    test "returns nil when given nil" do
      assert is_nil(ClusterHealthService.filter_participating_health_details(nil))
    end

    test "handles plain map format" do
      map = %{
        checks_health: %{value: :unknown, reason: ""},
        sbd_health: %{value: :passing, reason: ""},
        replication_health: %{value: :critical, reason: ""}
      }

      assert %{
               sbd_health: %{value: :passing, reason: ""},
               replication_health: %{value: :critical, reason: ""}
             } == ClusterHealthService.filter_participating_health_details(map)
    end
  end

  describe "filter_participating_health_details/1 with aggregate structs" do
    @aggregate_scenarios [
      %{
        name: "HANA with unknown optional healths and passing replication health",
        factory: :hana_cluster_health_details,
        attrs: [checks_health: :unknown, sbd_health: :unknown, replication_health: :passing],
        expected: %{replication_health: :passing}
      },
      %{
        name: "HANA with unknown replication health",
        factory: :hana_cluster_health_details,
        attrs: [checks_health: :unknown, sbd_health: :unknown, replication_health: :unknown],
        expected: %{replication_health: :unknown}
      },
      %{
        name: "HANA with all participating healths",
        factory: :hana_cluster_health_details,
        attrs: [checks_health: :passing, sbd_health: :warning, replication_health: :critical],
        expected: %{
          checks_health: :passing,
          sbd_health: :warning,
          replication_health: :critical
        }
      },
      %{
        name: "ASCS/ERS with unknown checks health and passing SBD health",
        factory: :ascs_ers_cluster_health_details,
        attrs: [checks_health: :unknown, sbd_health: :passing, distributed_health: :critical],
        expected: %{sbd_health: :passing, distributed_health: :critical}
      },
      %{
        name: "ASCS/ERS with unknown distributed health",
        factory: :ascs_ers_cluster_health_details,
        attrs: [checks_health: :unknown, sbd_health: :unknown, distributed_health: :unknown],
        expected: %{distributed_health: :unknown}
      },
      %{
        name: "ASCS/ERS with all participating healths",
        factory: :ascs_ers_cluster_health_details,
        attrs: [checks_health: :warning, sbd_health: :passing, distributed_health: :passing],
        expected: %{
          checks_health: :warning,
          sbd_health: :passing,
          distributed_health: :passing
        }
      }
    ]

    for scenario <- @aggregate_scenarios do
      @scenario scenario

      test "filters non-participating healths for #{scenario.name}" do
        health_details = build(@scenario.factory, @scenario.attrs)

        assert @scenario.expected ==
                 ClusterHealthService.filter_participating_health_details(health_details)
      end
    end
  end

  describe "filter_participating_health_details/1 with projection structs" do
    @projection_scenarios [
      %{
        name: "HANA with unknown optional healths and passing replication health",
        factory: :hana_cluster_health_details_projection,
        attrs: [
          checks_health: %{value: :unknown},
          sbd_health: %{value: :unknown},
          replication_health: %{value: :passing}
        ],
        expected: %{
          replication_health: %{value: :passing, reason: ""}
        }
      },
      %{
        name: "HANA with unknown replication health and passing SBD health",
        factory: :hana_cluster_health_details_projection,
        attrs: [
          checks_health: %{value: :unknown},
          sbd_health: %{value: :passing},
          replication_health: %{value: :unknown}
        ],
        expected: %{
          sbd_health: %{value: :passing, reason: ""},
          replication_health: %{value: :unknown, reason: ""}
        }
      },
      %{
        name: "ASCS/ERS with unknown optional healths and unknown distributed health",
        factory: :ascs_ers_cluster_health_details_projection,
        attrs: [
          checks_health: %{value: :unknown},
          sbd_health: %{value: :unknown},
          distributed_health: %{value: :unknown}
        ],
        expected: %{
          distributed_health: %{value: :unknown, reason: ""}
        }
      },
      %{
        name: "ASCS/ERS with all participating healths",
        factory: :ascs_ers_cluster_health_details_projection,
        attrs: [
          checks_health: %{value: :passing},
          sbd_health: %{value: :warning},
          distributed_health: %{value: :critical}
        ],
        expected: %{
          checks_health: %{value: :passing, reason: ""},
          sbd_health: %{value: :warning, reason: ""},
          distributed_health: %{value: :critical, reason: ""}
        }
      }
    ]

    for scenario <- @projection_scenarios do
      @scenario scenario

      test "filters non-participating healths for #{scenario.name}" do
        attrs =
          Enum.map(@scenario.attrs, fn {key, details} ->
            {key, struct!(HealthValueDetails, details)}
          end)

        expected =
          Map.new(@scenario.expected, fn {key, details} ->
            {key, struct!(HealthValueDetails, details)}
          end)

        health_details = build(@scenario.factory, attrs)

        assert expected ==
                 ClusterHealthService.filter_participating_health_details(health_details)
      end
    end
  end
end
