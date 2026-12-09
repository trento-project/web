# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Hosts.Projections.HostProjectorTest do
  use ExUnit.Case
  use Trento.DataCase

  import Phoenix.ChannelTest
  import TrentoWeb.ChannelCase

  import Trento.Factory

  require Trento.Hosts.Enums.Architecture, as: Architecture
  require Trento.Enums.Provider, as: Provider
  require Trento.Clusters.Enums.ClusterHostStatus, as: ClusterHostStatus
  require Trento.Enums.Health, as: Health
  require Trento.SoftwareUpdates.Enums.SoftwareUpdatesHealth, as: SoftwareUpdatesHealth

  alias Trento.Hosts.Projections.{
    HostHealthDetails,
    HostProjector,
    HostReadModel
  }

  alias Trento.Hosts.ValueObjects.{
    AwsProvider,
    AzureProvider,
    GcpProvider
  }

  alias Trento.Clusters.Events.{
    ClusterHostStatusChanged,
    HostAddedToCluster,
    HostRemovedFromCluster
  }

  alias Trento.Hosts.Events.{
    HeartbeatFailed,
    HeartbeatSucceeded,
    HostChecksSelected,
    HostDeregistered,
    HostDetailsUpdated,
    HostRestored,
    ProviderUpdated,
    SaptuneStatusUpdated
  }

  alias Trento.Support.HealthValueDetails

  alias Trento.ProjectorTestHelper
  alias Trento.Repo

  alias Trento.Support.StructHelper

  @moduletag :integration

  @endpoint TrentoWeb.Endpoint

  setup do
    {:ok, _, socket} =
      TrentoWeb.UserSocket
      |> socket("user_id", %{some: :assign})
      |> subscribe_and_join(TrentoWeb.MonitoringChannel, "monitoring:hosts")

    %{socket: socket}
  end

  setup do
    %HostReadModel{id: host_id, hostname: hostname, health_details: health_details} =
      insert(:host)

    %{host_id: host_id, hostname: hostname, health_details: health_details}
  end

  test "should project a new host when HostRegistered event is received" do
    event = build(:host_registered_event)

    ProjectorTestHelper.project(HostProjector, event, "host_projector")

    %{
      agent_version: agent_version,
      arch: arch,
      heartbeat: heartbeat,
      hostname: hostname,
      id: id,
      ip_addresses: ip_addresses,
      netmasks: netmasks,
      provider: provider,
      provider_data: provider_data,
      systemd_units: systemd_units,
      last_boot_timestamp: last_boot_timestamp
    } = host_projection = Repo.get!(HostReadModel, event.host_id)

    assert event.host_id == host_projection.id
    assert event.hostname == host_projection.hostname
    assert event.fully_qualified_domain_name == host_projection.fully_qualified_domain_name
    assert event.prometheus_targets == host_projection.prometheus_targets
    assert event.arch == host_projection.arch
    assert event.last_boot_timestamp == host_projection.last_boot_timestamp

    assert event.ip_addresses ==
             Enum.zip_with([ip_addresses, netmasks], fn [address, netmaks] ->
               "#{address}/#{netmaks}"
             end)

    assert event.agent_version == host_projection.agent_version
    assert event.heartbeat == host_projection.heartbeat
    assert event.systemd_units == host_projection.systemd_units

    assert %HostHealthDetails{
             checks_health: %HealthValueDetails{value: :unknown, reason: ""},
             saptune_health: %HealthValueDetails{value: :unknown, reason: ""},
             software_updates_discovery_health: %HealthValueDetails{
               value: :unknown,
               reason: "not_set"
             }
           } = host_projection.health_details

    expected_systemd_units = StructHelper.to_atomized_map(systemd_units)

    assert_broadcast "host_registered",
                     %{
                       agent_version: ^agent_version,
                       arch: ^arch,
                       cluster_id: nil,
                       heartbeat: ^heartbeat,
                       hostname: ^hostname,
                       id: ^id,
                       ip_addresses: ^ip_addresses,
                       netmasks: ^netmasks,
                       provider: ^provider,
                       provider_data: ^provider_data,
                       systemd_units: ^expected_systemd_units,
                       last_boot_timestamp: ^last_boot_timestamp
                     },
                     1000
  end

  test "should project an already existing host cluster_id and cluster_host_status when HostRegistered event is received" do
    %{id: host_id, cluster_id: cluster_id, cluster_host_status: cluster_host_status} =
      insert(:host)

    event = build(:host_registered_event, host_id: host_id)

    ProjectorTestHelper.project(HostProjector, event, "host_projector")

    host_projection = Repo.get!(HostReadModel, event.host_id)

    assert cluster_id == host_projection.cluster_id

    assert_broadcast "host_registered",
                     %{
                       id: ^host_id,
                       cluster_id: ^cluster_id,
                       cluster_host_status: ^cluster_host_status
                     },
                     1000
  end

  test "should project nil netmasks when HostRegistered event without netmasks is received" do
    event = build(:host_registered_event, ip_addresses: [Faker.Internet.ip_v4_address()])

    ProjectorTestHelper.project(HostProjector, event, "host_projector")

    %{
      ip_addresses: ip_addresses,
      netmasks: [nil]
    } = Repo.get!(HostReadModel, event.host_id)

    assert event.ip_addresses == ip_addresses

    assert_broadcast "host_registered",
                     %{
                       ip_addresses: ^ip_addresses,
                       netmasks: [nil]
                     },
                     1000
  end

  test "should update the cluster_id field when HostAddedToCluster event is received and the host was already registered" do
    insert(
      :host,
      id: host_id = UUID.uuid4(),
      hostname: hostname = Faker.StarWars.character(),
      cluster_id: nil
    )

    insert(:cluster, id: cluster_id = Faker.UUID.v4())

    status = ClusterHostStatus.online()

    event = %HostAddedToCluster{
      host_id: host_id,
      cluster_id: cluster_id,
      cluster_host_status: status
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    assert event.cluster_id == host_projection.cluster_id
    assert event.cluster_host_status == host_projection.cluster_host_status
    assert hostname == host_projection.hostname

    assert_broadcast "host_details_updated",
                     %{id: ^host_id, cluster_id: ^cluster_id, cluster_host_status: ^status},
                     1000
  end

  test "should project a new host with no additional properties when HostAddedToCluster event is received" do
    insert(:cluster, id: cluster_id = Faker.UUID.v4())

    status = ClusterHostStatus.online()

    %{host_id: host_id} =
      event = %HostAddedToCluster{
        host_id: Faker.UUID.v4(),
        cluster_id: cluster_id,
        cluster_host_status: status
      }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    assert event.cluster_id == host_projection.cluster_id
    assert nil == host_projection.hostname

    refute_broadcast "host_details_updated",
                     %{id: ^host_id, cluster_id: ^cluster_id, cluster_host_status: ^status},
                     1000
  end

  test "should set the cluster_id to nil if a HostRemovedFromCluster event is received and the host is still part of the cluster" do
    insert(:cluster, id: cluster_id = Faker.UUID.v4())

    insert(
      :host,
      id: host_id = UUID.uuid4(),
      hostname: Faker.StarWars.character(),
      cluster_id: cluster_id
    )

    event = %HostRemovedFromCluster{
      host_id: host_id,
      cluster_id: cluster_id
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    projection = Repo.get!(HostReadModel, host_id)

    assert nil == projection.cluster_id
    assert nil == projection.cluster_host_status

    assert_broadcast "host_details_updated",
                     %{id: ^host_id, cluster_id: nil, cluster_host_status: nil},
                     1000
  end

  test "should not set the cluster_id to nil if a HostRemovedFromCluster event is received and the host is not part of the cluster anymore" do
    insert(:cluster, id: cluster_id = Faker.UUID.v4())

    insert(
      :host,
      id: host_id = UUID.uuid4(),
      hostname: Faker.StarWars.character(),
      cluster_id: cluster_id
    )

    event = %HostRemovedFromCluster{
      host_id: host_id,
      cluster_id: UUID.uuid4()
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    projection = Repo.get!(HostReadModel, host_id)

    assert cluster_id == projection.cluster_id

    refute_broadcast "host_details_updated", %{id: ^host_id}
  end

  test "should update the cluster_host_status field when ClusterHostStatusChanged event is received" do
    insert(:cluster, id: cluster_id = Faker.UUID.v4())

    insert(
      :host,
      id: host_id = UUID.uuid4(),
      hostname: Faker.StarWars.character(),
      cluster_id: cluster_id,
      cluster_host_status: ClusterHostStatus.online()
    )

    event = %ClusterHostStatusChanged{
      host_id: host_id,
      cluster_id: cluster_id,
      cluster_host_status: ClusterHostStatus.offline()
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    projection = Repo.get!(HostReadModel, host_id)

    assert ClusterHostStatus.offline() == projection.cluster_host_status

    assert_broadcast "host_details_updated",
                     %{id: ^host_id, cluster_host_status: ClusterHostStatus.offline()},
                     1000
  end

  test "should update an existing host when HostDetailsUpdated event is received", %{
    host_id: host_id
  } do
    ip_address = Faker.Internet.ip_v4_address()
    netmask = Enum.random([16, 24, 32])

    %{
      agent_version: agent_version,
      arch: arch,
      hostname: hostname,
      systemd_units: systemd_units
    } =
      event = %HostDetailsUpdated{
        host_id: host_id,
        hostname: Faker.StarWars.character(),
        ip_addresses: ["#{ip_address}/#{netmask}"],
        agent_version: Faker.StarWars.planet(),
        cpu_count: Enum.random(1..16),
        total_memory_mb: Enum.random(1..128),
        socket_count: Enum.random(1..16),
        os_version: Faker.App.version(),
        arch: Enum.random(Architecture.values()),
        prometheus_targets: build(:host_prometheus_targets),
        systemd_units: build_list(2, :host_systemd_unit)
      }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    assert event.host_id == host_projection.id
    assert event.hostname == host_projection.hostname
    assert [ip_address] == host_projection.ip_addresses
    assert [netmask] == host_projection.netmasks
    assert event.agent_version == host_projection.agent_version
    assert event.prometheus_targets == host_projection.prometheus_targets
    assert event.arch == host_projection.arch
    assert event.systemd_units == host_projection.systemd_units

    expected_systemd_units = StructHelper.to_atomized_map(systemd_units)

    assert_broadcast "host_details_updated",
                     %{
                       agent_version: ^agent_version,
                       arch: ^arch,
                       hostname: ^hostname,
                       id: ^host_id,
                       ip_addresses: [^ip_address],
                       netmasks: [^netmask],
                       provider_data: nil,
                       systemd_units: ^expected_systemd_units
                     },
                     1000
  end

  test "should update the selected_checks field when event is received" do
    %{id: host_id} = insert(:host)

    cases = [
      %{checks: [Faker.StarWars.character(), Faker.StarWars.character()]},
      %{checks: []}
    ]

    Enum.each(cases, fn %{checks: checks} ->
      event = %HostChecksSelected{host_id: host_id, checks: checks}

      ProjectorTestHelper.project(HostProjector, event, "host_projector")
      host_projection = Repo.get!(HostReadModel, event.host_id)

      assert event.checks == host_projection.selected_checks

      assert_broadcast "host_details_updated",
                       %{selected_checks: ^checks, id: ^host_id},
                       1000
    end)
  end

  test "should update the heartbeat field to passing status when HeartbeatSucceeded is received",
       %{host_id: host_id} do
    event = %HeartbeatSucceeded{
      host_id: host_id
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")

    %{hostname: hostname, heartbeat: heartbeat, stale_at: stale_at} =
      Repo.get!(HostReadModel, event.host_id)

    assert :passing == heartbeat
    assert nil == stale_at

    assert_broadcast "heartbeat_succeded",
                     heartbeat_payload,
                     1000

    assert %{
             id: ^host_id,
             hostname: ^hostname
           } = heartbeat_payload

    refute Map.has_key?(heartbeat_payload, :stale_at)
  end

  test "should update the heartbeat field to critical status when HeartbeatFailed is received", %{
    host_id: host_id
  } do
    event = %HeartbeatFailed{
      host_id: host_id
    }

    event_created_at = DateTime.utc_now()

    ProjectorTestHelper.project(
      HostProjector,
      event,
      %{created_at: event_created_at},
      "host_projector"
    )

    %{hostname: hostname, heartbeat: heartbeat, stale_at: stale_at} =
      Repo.get!(HostReadModel, event.host_id)

    assert :critical == heartbeat
    assert event_created_at == stale_at

    assert_broadcast "heartbeat_failed",
                     %{
                       id: ^host_id,
                       hostname: ^hostname,
                       stale_at: ^event_created_at
                     },
                     1000
  end

  test "should update the provider field when ProviderUpdated is received with Azure provider type",
       %{
         host_id: host_id
       } do
    event = %ProviderUpdated{
      host_id: host_id,
      provider: Provider.azure(),
      provider_data: %AzureProvider{
        vm_name: "vmhdbdev01",
        data_disk_number: 7,
        location: "westeurope",
        offer: "sles-sap-15-sp3-byos",
        resource_group: "/subscriptions/00000000-0000-0000-0000-000000000000",
        sku: "gen2",
        vm_size: "Standard_E4s_v3",
        admin_username: "cloudadmin"
      }
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    expected_azure_model = %{
      "vm_name" => "vmhdbdev01",
      "data_disk_number" => 7,
      "location" => "westeurope",
      "offer" => "sles-sap-15-sp3-byos",
      "resource_group" => "/subscriptions/00000000-0000-0000-0000-000000000000",
      "sku" => "gen2",
      "vm_size" => "Standard_E4s_v3",
      "admin_username" => "cloudadmin"
    }

    assert :azure == host_projection.provider
    assert expected_azure_model == host_projection.provider_data

    broadcast_provider_data =
      Map.new(expected_azure_model, fn {k, v} -> {String.to_atom(k), v} end)

    assert_broadcast "host_details_updated",
                     %{
                       id: ^host_id,
                       provider: :azure,
                       provider_data: ^broadcast_provider_data
                     },
                     1000
  end

  test "should update the provider field when ProviderUpdated is received with AWS provider type",
       %{
         host_id: host_id
       } do
    event = %ProviderUpdated{
      host_id: host_id,
      provider: Provider.aws(),
      provider_data: %AwsProvider{
        account_id: "12345",
        ami_id: "ami-12345",
        availability_zone: "eu-west-1a",
        data_disk_number: 1,
        instance_id: "i-12345",
        instance_type: "t3.micro",
        region: "eu-west-1",
        vpc_id: "vpc-12345"
      }
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    expected_aws_model = %{
      "account_id" => "12345",
      "ami_id" => "ami-12345",
      "availability_zone" => "eu-west-1a",
      "data_disk_number" => 1,
      "instance_id" => "i-12345",
      "instance_type" => "t3.micro",
      "region" => "eu-west-1",
      "vpc_id" => "vpc-12345"
    }

    assert Provider.aws() == host_projection.provider
    assert expected_aws_model == host_projection.provider_data

    broadcast_provider_data = Map.new(expected_aws_model, fn {k, v} -> {String.to_atom(k), v} end)

    assert_broadcast "host_details_updated",
                     %{
                       id: ^host_id,
                       provider: :aws,
                       provider_data: ^broadcast_provider_data
                     },
                     1000
  end

  test "should update the provider field when ProviderUpdated is received with GCP provider type",
       %{
         host_id: host_id
       } do
    event = %ProviderUpdated{
      host_id: host_id,
      provider: Provider.gcp(),
      provider_data: %GcpProvider{
        disk_number: 4,
        image: "sles-15-sp1-sap-byos-v20220126",
        instance_name: "vmhana01",
        machine_type: "n1-highmem-8",
        network: "network",
        project_id: "123456",
        zone: "europe-west1-b"
      }
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, event.host_id)

    expected_gcp_model = %{
      "disk_number" => 4,
      "image" => "sles-15-sp1-sap-byos-v20220126",
      "instance_name" => "vmhana01",
      "machine_type" => "n1-highmem-8",
      "network" => "network",
      "project_id" => "123456",
      "zone" => "europe-west1-b"
    }

    assert :gcp == host_projection.provider
    assert expected_gcp_model == host_projection.provider_data

    broadcast_provider_data = Map.new(expected_gcp_model, fn {k, v} -> {String.to_atom(k), v} end)

    assert_broadcast "host_details_updated",
                     %{
                       id: ^host_id,
                       provider: :gcp,
                       provider_data: ^broadcast_provider_data
                     },
                     1000
  end

  test "should set deregistered_at to nil when HostRestored is received" do
    %{id: host_id} =
      insert(
        :host,
        deregistered_at: DateTime.utc_now()
      )

    insert_list(5, :tag, resource_id: host_id)
    insert_list(5, :sles_subscription, host_id: host_id)

    event = %HostRestored{
      host_id: host_id
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")

    %{
      agent_version: agent_version,
      heartbeat: heartbeat,
      hostname: hostname,
      id: id,
      ip_addresses: ip_addresses,
      cluster_id: cluster_id,
      cluster_host_status: cluster_host_status,
      provider: provider,
      provider_data: provider_data,
      deregistered_at: deregistered_at,
      sles_subscriptions: sles_subscriptions,
      tags: tags,
      systemd_units: systemd_units
    } =
      HostReadModel
      |> Repo.get!(host_id)
      |> Repo.preload([:sles_subscriptions, :tags])

    assert nil == deregistered_at

    expected_systemd_units = StructHelper.to_atomized_map(systemd_units)
    expected_sles_subscriptions = StructHelper.to_atomized_map(sles_subscriptions)
    expected_tags = StructHelper.to_atomized_map(tags)

    assert_broadcast "host_restored",
                     %{
                       agent_version: ^agent_version,
                       cluster_id: ^cluster_id,
                       cluster_host_status: ^cluster_host_status,
                       heartbeat: ^heartbeat,
                       hostname: ^hostname,
                       id: ^id,
                       ip_addresses: ^ip_addresses,
                       provider: ^provider,
                       provider_data: ^provider_data,
                       sles_subscriptions: ^expected_sles_subscriptions,
                       tags: ^expected_tags,
                       systemd_units: ^expected_systemd_units
                     },
                     1000
  end

  test "should update the deregistered_at field when HostDeregistered is received",
       %{
         host_id: host_id,
         hostname: hostname
       } do
    timestamp = DateTime.utc_now()

    event = %HostDeregistered{
      host_id: host_id,
      deregistered_at: timestamp
    }

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, host_id)

    assert timestamp == host_projection.deregistered_at

    assert_broadcast "host_deregistered",
                     %{
                       id: ^host_id,
                       hostname: ^hostname
                     },
                     1000
  end

  test "should update the saptune_status field when SaptuneStatusUpdated is received",
       %{
         host_id: host_id,
         hostname: hostname
       } do
    saptune_status = build(:saptune_status)
    map_saptune_status = Map.from_struct(saptune_status)

    event = %SaptuneStatusUpdated{
      host_id: host_id,
      status: saptune_status
    }

    expected_status = StructHelper.to_atomized_map(saptune_status)

    ProjectorTestHelper.project(HostProjector, event, "host_projector")
    host_projection = Repo.get!(HostReadModel, host_id)

    assert expected_status == host_projection.saptune_status

    assert_broadcast "saptune_status_updated",
                     %{
                       id: ^host_id,
                       hostname: ^hostname,
                       status: ^map_saptune_status
                     },
                     1000
  end

  test "should project a host's health when HostHealthChanged is emitted" do
    health_changing_scenarios = [
      %{
        initial_health: :passing,
        emitted_health: :warning
      },
      %{
        initial_health: :passing,
        emitted_health: :critical
      },
      %{
        initial_health: :warning,
        emitted_health: :critical
      }
    ]

    for %{
          initial_health: initial_health,
          emitted_health: emitted_health
        } <- health_changing_scenarios do
      %HostReadModel{id: host_id} = insert(:host, health: initial_health)

      event = build(:host_health_changed_event, host_id: host_id, health: emitted_health)

      ProjectorTestHelper.project(HostProjector, event, "host_projector")

      %HostReadModel{health: projected_health} = Repo.get!(HostReadModel, host_id)

      assert emitted_health == projected_health

      assert_broadcast "host_health_changed",
                       %{
                         id: ^host_id,
                         health: ^projected_health
                       },
                       1000
    end
  end

  describe "Individual health change" do
    @scenarios [
      %{
        name: "HostChecksHealthChanged",
        health_key: :checks_health,
        event_factory: :host_checks_health_changed
      },
      %{
        name: "HostSaptuneHealthChanged",
        health_key: :saptune_health,
        event_factory: :host_saptune_health_changed_event
      }
    ]

    for scenario <- @scenarios do
      @scenario scenario

      test "#{scenario.name} projects its change into the read model", %{host_id: host_id} do
        health_key = @scenario.health_key

        event =
          %{^health_key => expected_health} =
          build(@scenario.event_factory, host_id: host_id)

        ProjectorTestHelper.project(HostProjector, event, "host_projector")

        %{health_details: %{^health_key => actual_health_details_value}} =
          Repo.get!(HostReadModel, host_id)

        assert %HealthValueDetails{value: expected_health, reason: ""} ===
                 actual_health_details_value
      end
    end

    @software_updates_scenarios [
      %{health: SoftwareUpdatesHealth.passing(), expected_value: :passing, expected_reason: ""},
      %{health: SoftwareUpdatesHealth.warning(), expected_value: :warning, expected_reason: ""},
      %{health: SoftwareUpdatesHealth.critical(), expected_value: :critical, expected_reason: ""},
      %{health: SoftwareUpdatesHealth.unknown(), expected_value: :unknown, expected_reason: ""},
      %{
        health: SoftwareUpdatesHealth.not_set(),
        expected_value: :unknown,
        expected_reason: "not_set"
      }
    ]

    for scenario <- @software_updates_scenarios do
      @scenario scenario

      test "SoftwareUpdatesHealthChanged with health #{scenario.health} projects value #{scenario.expected_value} and reason #{inspect(scenario.expected_reason)}",
           %{host_id: host_id} do
        event =
          build(:software_updates_discovery_health_changed_event,
            host_id: host_id,
            health: @scenario.health
          )

        ProjectorTestHelper.project(HostProjector, event, "host_projector")

        %{health_details: %{software_updates_discovery_health: actual_health_details_value}} =
          Repo.get!(HostReadModel, host_id)

        assert %HealthValueDetails{
                 value: @scenario.expected_value,
                 reason: @scenario.expected_reason
               } === actual_health_details_value
      end
    end

    test "SoftwareUpdatesDiscoveryCleared projects unknown health and not_set reason",
         %{host_id: host_id} do
      event = build(:software_updates_discovery_cleared_event, host_id: host_id)

      ProjectorTestHelper.project(HostProjector, event, "host_projector")

      %{health_details: %{software_updates_discovery_health: actual_health_details_value}} =
        Repo.get!(HostReadModel, host_id)

      assert %HealthValueDetails{value: :unknown, reason: "not_set"} ===
               actual_health_details_value
    end

    @broadcast_scenarios [
      %{
        name: "HostChecksHealthChanged",
        event_factory: :host_checks_health_changed,
        event_health_field: :checks_health,
        characteristic_field: :checks_health
      },
      %{
        name: "HostSaptuneHealthChanged",
        event_factory: :host_saptune_health_changed_event,
        event_health_field: :saptune_health,
        characteristic_field: :saptune_health
      },
      %{
        name: "SoftwareUpdatesHealthChanged",
        event_factory: :software_updates_discovery_health_changed_event,
        event_health_field: :health,
        characteristic_field: :software_updates_discovery_health
      }
    ]

    for scenario <- @broadcast_scenarios do
      @scenario scenario

      test "#{scenario.name} broadcast its change to phoenix channel", %{
        host_id: host_id,
        health_details: health_details
      } do
        characteristic_field = @scenario.characteristic_field
        event_health_field = @scenario.event_health_field

        current_health = Map.get(health_details, characteristic_field).value
        new_health = Enum.random(Health.values() -- [current_health, Health.unknown()])

        event =
          build(@scenario.event_factory, [
            {:host_id, host_id},
            {event_health_field, new_health}
          ])

        ProjectorTestHelper.project(HostProjector, event, "host_projector")

        assert_broadcast(
          "host_health_details_changed",
          %{id: ^host_id, health_details: %{^characteristic_field => _}} = message,
          1000
        )

        expected_keys =
          MapSet.new([
            :id,
            :health_details
          ])

        assert expected_keys == MapSet.new(Map.keys(message))

        # Check message can be properly encoded to JSON
        assert {:ok, _} = Jason.encode(message)
      end
    end

    test "SoftwareUpdatesDiscoveryCleared broadcast its change to phoenix channel", %{
      host_id: host_id
    } do
      event = build(:software_updates_discovery_cleared_event, host_id: host_id)

      ProjectorTestHelper.project(HostProjector, event, "host_projector")

      assert_broadcast(
        "host_health_details_changed",
        %{id: ^host_id, health_details: broadcasted_health_details} = message,
        1000
      )

      refute Map.has_key?(broadcasted_health_details, :software_updates_discovery_health)

      expected_keys =
        MapSet.new([
          :id,
          :health_details
        ])

      assert expected_keys == MapSet.new(Map.keys(message))

      # Check message can be properly encoded to JSON
      assert {:ok, _} = Jason.encode(message)
    end

    for scenario <- @broadcast_scenarios do
      @scenario scenario

      test "#{scenario.name} projects its change into the read model when health_details is nil" do
        characteristic_field = @scenario.characteristic_field
        event_health_field = @scenario.event_health_field

        %{id: host_id} = insert(:host, health_details: nil)

        event =
          build(@scenario.event_factory, [
            {:host_id, host_id},
            {event_health_field, :passing}
          ])

        ProjectorTestHelper.project(HostProjector, event, "host_projector")

        %{health_details: health_details} = Repo.get!(HostReadModel, host_id)

        expected_health_details =
          Map.put(
            %HostHealthDetails{
              checks_health: %HealthValueDetails{value: :unknown, reason: ""},
              saptune_health: %HealthValueDetails{value: :unknown, reason: ""},
              software_updates_discovery_health: %HealthValueDetails{value: :unknown, reason: ""}
            },
            characteristic_field,
            %HealthValueDetails{value: :passing, reason: ""}
          )

        assert expected_health_details == health_details
      end
    end

    for scenario <- @broadcast_scenarios do
      @scenario scenario

      test "#{scenario.name} broadcast its change to phoenix channel when health_details is nil" do
        characteristic_field = @scenario.characteristic_field
        event_health_field = @scenario.event_health_field

        %{id: host_id} = insert(:host, health_details: nil)

        event =
          build(@scenario.event_factory, [
            {:host_id, host_id},
            {event_health_field, :passing}
          ])

        ProjectorTestHelper.project(HostProjector, event, "host_projector")

        assert_broadcast(
          "host_health_details_changed",
          %{id: ^host_id, health_details: %{^characteristic_field => _}} = message,
          1000
        )

        expected_keys =
          MapSet.new([
            :id,
            :health_details
          ])

        assert expected_keys == MapSet.new(Map.keys(message))

        # Check message can be properly encoded to JSON
        assert {:ok, _} = Jason.encode(message)
      end
    end
  end
end
