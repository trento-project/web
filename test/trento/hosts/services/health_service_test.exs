# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Hosts.Services.HealthServiceTest do
  @moduledoc false

  use ExUnit.Case

  import Trento.Factory

  alias Trento.Hosts.Services.HealthService, as: HostHealthService
  alias Trento.Support.HealthValueDetails

  describe "filter_participating_health_details/1" do
    test "returns nil when given nil" do
      assert is_nil(HostHealthService.filter_participating_health_details(nil))
    end

    test "handles plain map format" do
      map = %{
        checks_health: %{value: :unknown, reason: ""},
        sbd_health: %{value: :passing, reason: ""},
        software_updates_discovery_health: %{value: :critical, reason: ""}
      }

      assert %{
               sbd_health: %{value: :passing, reason: ""},
               software_updates_discovery_health: %{value: :critical, reason: ""}
             } == HostHealthService.filter_participating_health_details(map)
    end
  end

  describe "filter_participating_health_details/1 with aggregate structs" do
    @aggregate_scenarios [
      %{
        name: "unknown checks health, passing saptune health, not_set software updates",
        attrs: [
          checks_health: :unknown,
          saptune_health: :passing,
          software_updates_discovery_health: :not_set
        ],
        expected: %{saptune_health: :passing}
      },
      %{
        name: "all unknown or not_set healths",
        attrs: [
          checks_health: :unknown,
          saptune_health: :unknown,
          software_updates_discovery_health: :not_set
        ],
        expected: %{}
      },
      %{
        name: "unknown checks and saptune, unknown software updates",
        attrs: [
          checks_health: :unknown,
          saptune_health: :unknown,
          software_updates_discovery_health: :unknown
        ],
        expected: %{software_updates_discovery_health: :unknown}
      },
      %{
        name: "all participating healths",
        attrs: [
          checks_health: :passing,
          saptune_health: :warning,
          software_updates_discovery_health: :critical
        ],
        expected: %{
          checks_health: :passing,
          saptune_health: :warning,
          software_updates_discovery_health: :critical
        }
      },
      %{
        name: "passing checks health with not_set software updates and unknown saptune",
        attrs: [
          checks_health: :passing,
          saptune_health: :unknown,
          software_updates_discovery_health: :not_set
        ],
        expected: %{checks_health: :passing}
      }
    ]

    for scenario <- @aggregate_scenarios do
      @scenario scenario

      test "filters non-participating healths for #{scenario.name}" do
        health_details = build(:host_health_details, @scenario.attrs)

        assert @scenario.expected ==
                 HostHealthService.filter_participating_health_details(health_details)
      end
    end
  end

  describe "filter_participating_health_details/1 with projection structs" do
    @projection_scenarios [
      %{
        name: "unknown checks health, passing saptune health, not_set software updates",
        attrs: [
          checks_health: %{value: :unknown},
          saptune_health: %{value: :passing},
          software_updates_discovery_health: %{
            value: :unknown,
            reason: "not_set"
          }
        ],
        expected: %{
          saptune_health: %{value: :passing, reason: ""}
        }
      },
      %{
        name: "all unknown or not_set healths",
        attrs: [
          checks_health: %{value: :unknown},
          saptune_health: %{value: :unknown},
          software_updates_discovery_health: %{
            value: :unknown,
            reason: "not_set"
          }
        ],
        expected: %{}
      },
      %{
        name: "unknown software updates with empty reason",
        attrs: [
          checks_health: %{value: :unknown},
          saptune_health: %{value: :unknown},
          software_updates_discovery_health: %{
            value: :unknown
          }
        ],
        expected: %{
          software_updates_discovery_health: %{
            value: :unknown,
            reason: ""
          }
        }
      },
      %{
        name: "all participating healths",
        attrs: [
          checks_health: %{value: :passing},
          saptune_health: %{value: :warning},
          software_updates_discovery_health: %{
            value: :critical
          }
        ],
        expected: %{
          checks_health: %{value: :passing, reason: ""},
          saptune_health: %{value: :warning, reason: ""},
          software_updates_discovery_health: %{
            value: :critical,
            reason: ""
          }
        }
      },
      %{
        name: "passing checks health with not_set software updates and unknown saptune",
        attrs: [
          checks_health: %{value: :passing},
          saptune_health: %{value: :unknown},
          software_updates_discovery_health: %{
            value: :unknown,
            reason: "not_set"
          }
        ],
        expected: %{
          checks_health: %{value: :passing, reason: ""}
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

        health_details = build(:host_health_details_projection, attrs)

        assert expected ==
                 HostHealthService.filter_participating_health_details(health_details)
      end
    end
  end
end
