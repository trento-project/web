# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.SapSystems.Projections.SapSystemProjectorTest do
  use ExUnit.Case
  use Trento.DataCase

  import Phoenix.ChannelTest
  import TrentoWeb.ChannelCase

  import Trento.Factory

  require Trento.SapSystems.Enums.EnsaVersion, as: EnsaVersion
  require Trento.SapSystems.Enums.Status, as: Status

  alias Trento.SapSystems.Projections.{
    ApplicationInstanceReadModel,
    SapSystemHealthDetails,
    SapSystemProjector,
    SapSystemReadModel
  }

  alias Trento.SapSystems.Events.{
    ApplicationInstanceDataMarkedInSync,
    ApplicationInstanceDataMarkedStale,
    ApplicationInstanceDeregistered,
    ApplicationInstanceMarkedAbsent,
    ApplicationInstanceMarkedPresent,
    ApplicationInstanceMoved,
    ApplicationInstanceStatusChanged,
    SapSystemDataMarkedInSync,
    SapSystemDataMarkedStale,
    SapSystemDeregistered,
    SapSystemHealthChanged,
    SapSystemRestored,
    SapSystemUpdated
  }

  alias Trento.Support.HealthValueDetails

  alias Trento.ProjectorTestHelper
  alias Trento.Repo

  @moduletag :integration

  @endpoint TrentoWeb.Endpoint

  setup do
    {:ok, _, socket} =
      TrentoWeb.UserSocket
      |> socket("user_id", %{some: :assign})
      |> subscribe_and_join(TrentoWeb.MonitoringChannel, "monitoring:sap_systems")

    %{socket: socket}
  end

  test "should project a new SAP System when a SapSystemRegistered event is received" do
    %{id: database_id, sid: database_sid, health: database_health} = insert(:database)

    event =
      build(:sap_system_registered_event,
        database_id: database_id,
        database_health: database_health
      )

    insert(:application_instance,
      sap_system_id: event.sap_system_id,
      status: Status.green()
    )

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{
      db_host: db_host,
      tenant: tenant,
      id: id,
      sid: sid,
      health: health,
      ensa_version: ensa_version,
      health_details: health_details
    } = projection = Repo.get!(SapSystemReadModel, event.sap_system_id)

    assert event.sid == projection.sid
    assert event.tenant == projection.tenant
    assert event.db_host == projection.db_host
    assert event.health == projection.health
    assert event.ensa_version == projection.ensa_version
    assert event.database_id == projection.database_id

    assert %SapSystemHealthDetails{
             instances_health: %HealthValueDetails{value: :passing, reason: ""},
             database_health: %HealthValueDetails{value: ^database_health, reason: ""}
           } = health_details

    assert_broadcast(
      "sap_system_registered",
      %{
        db_host: ^db_host,
        health: ^health,
        id: ^id,
        sid: ^sid,
        tenant: ^tenant,
        ensa_version: ^ensa_version,
        database_id: ^database_id,
        database_sid: ^database_sid,
        database_health: ^database_health
      },
      1000
    )
  end

  test "should project a new SAP System when a legacy SapSystemRegistered event without database_health is received" do
    %{id: database_id} = insert(:database)

    event =
      build(:sap_system_registered_event,
        database_id: database_id,
        database_health: nil
      )

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{
      health_details: health_details
    } = Repo.get!(SapSystemReadModel, event.sap_system_id)

    assert %SapSystemHealthDetails{
             instances_health: %HealthValueDetails{value: :unknown, reason: ""},
             database_health: %HealthValueDetails{value: :unknown, reason: ""}
           } = health_details
  end

  test "should update the health of a SAP System when a SapSystemHealthChanged event is received" do
    %{id: sap_system_id} = insert(:sap_system)
    event = %SapSystemHealthChanged{sap_system_id: sap_system_id, health: :critical}

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")
    %{health: health} = projection = Repo.get!(SapSystemReadModel, event.sap_system_id)

    assert event.health == projection.health

    assert_broadcast(
      "sap_system_health_changed",
      %{
        id: ^sap_system_id,
        health: ^health
      },
      1000
    )
  end

  test "should project a new application instance when ApplicationInstanceRegistered event is received" do
    event = build(:application_instance_registered_event)
    sap_system_id = event.sap_system_id

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{
      sid: sid,
      host_id: host_id,
      instance_number: instance_number,
      instance_hostname: instance_hostname,
      status: status,
      features: features,
      start_priority: start_priority
    } =
      projection =
      Repo.get_by(ApplicationInstanceReadModel,
        sap_system_id: event.sap_system_id,
        instance_number: event.instance_number,
        host_id: event.host_id
      )

    assert event.sid == projection.sid
    assert event.instance_number == projection.instance_number
    assert event.features == projection.features
    assert event.host_id == projection.host_id
    assert event.status == projection.status

    assert_broadcast(
      "application_instance_registered",
      %{
        features: ^features,
        status: ^status,
        host_id: ^host_id,
        http_port: 8080,
        https_port: 8443,
        instance_hostname: ^instance_hostname,
        instance_number: ^instance_number,
        sap_system_id: ^sap_system_id,
        sid: ^sid,
        start_priority: ^start_priority
      },
      1000
    )

    refute_broadcast("sap_system_health_details_changed", %{}, 500)
  end

  test "should move the application instance when an ApplicationInstanceMoved is received" do
    insert(:sap_system, id: sap_system_id = Faker.UUID.v4())

    %{host_id: old_host_id, instance_number: instance_number, sid: sid} =
      insert(:application_instance, sap_system_id: sap_system_id)

    event = %ApplicationInstanceMoved{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      old_host_id: old_host_id,
      new_host_id: new_host_id = Faker.UUID.v4()
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    application_instance =
      Repo.get_by!(ApplicationInstanceReadModel,
        sap_system_id: event.sap_system_id,
        instance_number: event.instance_number
      )

    assert application_instance.host_id == event.new_host_id

    assert_broadcast(
      "application_instance_moved",
      %{
        sap_system_id: ^sap_system_id,
        instance_number: ^instance_number,
        old_host_id: ^old_host_id,
        new_host_id: ^new_host_id,
        sid: ^sid
      },
      1000
    )
  end

  test "should broadcast application_instance_status_changed when ApplicationInstanceStatusChanged event is received" do
    %{id: sap_system_id} = insert(:sap_system)
    event = build(:application_instance_registered_event, sap_system_id: sap_system_id)

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{
      host_id: host_id,
      instance_number: instance_number
    } =
      Repo.get_by(ApplicationInstanceReadModel,
        sap_system_id: event.sap_system_id,
        instance_number: event.instance_number,
        host_id: event.host_id
      )

    health_event = %ApplicationInstanceStatusChanged{
      sap_system_id: sap_system_id,
      status: Status.red(),
      instance_number: instance_number,
      host_id: host_id
    }

    ProjectorTestHelper.project(SapSystemProjector, health_event, "sap_system_projector")

    assert_broadcast(
      "application_instance_status_changed",
      %{
        status: Status.red(),
        host_id: ^host_id,
        instance_number: ^instance_number,
        sap_system_id: ^sap_system_id
      },
      1000
    )
  end

  test "should update the absent_at field when ApplicationInstanceMarkedAbsent event is received" do
    %{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id,
      sid: sid
    } = insert(:application_instance)

    absent_at = DateTime.utc_now()

    marked_absent_event = %ApplicationInstanceMarkedAbsent{
      instance_number: instance_number,
      host_id: host_id,
      sap_system_id: sap_system_id,
      absent_at: absent_at
    }

    ProjectorTestHelper.project(SapSystemProjector, marked_absent_event, "sap_system_projector")

    assert_broadcast(
      "application_instance_absent_at_changed",
      %{
        instance_number: ^instance_number,
        host_id: ^host_id,
        sap_system_id: ^sap_system_id,
        sid: ^sid,
        absent_at: ^absent_at
      },
      1000
    )
  end

  test "should update the absent_at field when ApplicationInstanceMarkedPresent event is received" do
    %{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id,
      sid: sid
    } = insert(:application_instance, absent_at: DateTime.utc_now())

    marked_present_event = %ApplicationInstanceMarkedPresent{
      instance_number: instance_number,
      host_id: host_id,
      sap_system_id: sap_system_id
    }

    ProjectorTestHelper.project(SapSystemProjector, marked_present_event, "sap_system_projector")

    assert_broadcast(
      "application_instance_absent_at_changed",
      %{
        instance_number: ^instance_number,
        host_id: ^host_id,
        sap_system_id: ^sap_system_id,
        sid: ^sid,
        absent_at: nil
      },
      1000
    )
  end

  test "should update read model after deregistration" do
    deregistered_at = DateTime.utc_now()

    %{sid: sid} = insert(:sap_system, id: sap_system_id = Faker.UUID.v4())

    event = %SapSystemDeregistered{
      sap_system_id: sap_system_id,
      deregistered_at: deregistered_at
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    projection = Repo.get(SapSystemReadModel, sap_system_id)

    assert_broadcast(
      "sap_system_deregistered",
      %{id: ^sap_system_id, sid: ^sid},
      1000
    )

    assert deregistered_at == projection.deregistered_at
  end

  test "should restore a SAP system when SapSystemRestored is received" do
    %{id: database_id, sid: database_sid, health: database_health} = insert(:database)

    %{tenant: tenant, id: sap_system_id, sid: sid} =
      insert(:sap_system, deregistered_at: DateTime.utc_now(), database_id: database_id)

    database_instance =
      insert(:database_instance, database_id: database_id)
      |> Map.from_struct()
      |> Map.delete(:__meta__)
      |> Map.delete(:host)

    application_instance =
      insert(:application_instance, sap_system_id: sap_system_id, status: Status.green())
      |> Map.from_struct()
      |> Map.delete(:__meta__)
      |> Map.delete(:host)
      |> Map.delete(:sap_system)

    insert_list(5, :tag, resource_id: sap_system_id)

    new_db_host = Faker.Internet.ip_v4_address()
    new_health = :passing

    event = %SapSystemRestored{
      sap_system_id: sap_system_id,
      tenant: tenant,
      db_host: new_db_host,
      health: new_health,
      database_health: database_health
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{tags: tags} =
      projection =
      SapSystemReadModel
      |> Repo.get(sap_system_id)
      |> Repo.preload([:tags, :database])

    adapted_database_instance =
      database_instance
      |> Map.put(:sap_system_id, database_id)
      |> Map.put(:health, :unknown)

    adapted_application_instance = Map.put(application_instance, :health, :passing)

    assert %SapSystemHealthDetails{
             instances_health: %HealthValueDetails{value: :passing, reason: ""},
             database_health: %HealthValueDetails{value: ^database_health, reason: ""}
           } = projection.health_details

    assert_broadcast(
      "sap_system_restored",
      %{
        db_host: ^new_db_host,
        health: ^new_health,
        health_details: %{
          instances_health: %{value: :passing},
          database_health: %{value: ^database_health}
        },
        id: ^sap_system_id,
        sid: ^sid,
        tenant: ^tenant,
        database_instances: [^adapted_database_instance],
        application_instances: [^adapted_application_instance],
        tags: ^tags,
        database_sid: ^database_sid,
        database_id: ^database_id
      },
      1000
    )

    assert nil == projection.deregistered_at
  end

  test "should remove an application instance from the read model after a deregistration" do
    deregistered_at = DateTime.utc_now()

    %{
      sid: sid,
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id
    } = insert(:application_instance)

    insert_list(4, :application_instance)

    event = %ApplicationInstanceDeregistered{
      instance_number: instance_number,
      host_id: host_id,
      sap_system_id: sap_system_id,
      deregistered_at: deregistered_at
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    assert nil ==
             Repo.get_by(ApplicationInstanceReadModel,
               sap_system_id: sap_system_id,
               instance_number: instance_number,
               host_id: host_id
             )

    assert 4 ==
             ApplicationInstanceReadModel
             |> Repo.all()
             |> Enum.count()

    assert_broadcast(
      "application_instance_deregistered",
      %{
        sap_system_id: ^sap_system_id,
        instance_number: ^instance_number,
        host_id: ^host_id,
        sid: ^sid
      },
      1000
    )
  end

  test "should update an already existing SAP System when a SapSystemUpdated event is received" do
    insert(:sap_system, id: sap_system_id = Faker.UUID.v4(), ensa_version: EnsaVersion.no_ensa())

    event = %SapSystemUpdated{
      sap_system_id: sap_system_id,
      ensa_version: EnsaVersion.ensa1()
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    %{
      id: id,
      ensa_version: ensa_version
    } = Repo.get!(SapSystemReadModel, event.sap_system_id)

    assert event.ensa_version == ensa_version

    assert_broadcast(
      "sap_system_updated",
      %{
        id: ^id,
        ensa_version: ^ensa_version
      },
      1000
    )
  end

  test "should mark application instance data as stale when ApplicationInstanceDataMarkedStale event is received" do
    stale_at = DateTime.utc_now()

    %{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id
    } = insert(:application_instance, stale_at: nil)

    event = %ApplicationInstanceDataMarkedStale{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id,
      stale_at: stale_at
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    application_instance =
      Repo.get_by(ApplicationInstanceReadModel,
        sap_system_id: sap_system_id,
        instance_number: instance_number,
        host_id: host_id
      )

    assert application_instance.stale_at == stale_at

    assert_broadcast(
      "application_instance_stale_changed",
      %{
        instance_number: ^instance_number,
        host_id: ^host_id,
        sap_system_id: ^sap_system_id,
        stale_at: ^stale_at
      },
      1000
    )
  end

  test "should mark application instance data as fresh when ApplicationInstanceDataMarkedInSync event is received" do
    %{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id
    } = insert(:application_instance, stale_at: DateTime.utc_now())

    event = %ApplicationInstanceDataMarkedInSync{
      sap_system_id: sap_system_id,
      instance_number: instance_number,
      host_id: host_id
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    application_instance =
      Repo.get_by(ApplicationInstanceReadModel,
        sap_system_id: sap_system_id,
        instance_number: instance_number,
        host_id: host_id
      )

    assert application_instance.stale_at == nil

    assert_broadcast(
      "application_instance_stale_changed",
      %{
        instance_number: ^instance_number,
        host_id: ^host_id,
        sap_system_id: ^sap_system_id,
        stale_at: nil
      },
      1000
    )
  end

  test "should mark SAP system data as stale when SapSystemDataMarkedStale event is received" do
    %{id: sap_system_id} = insert(:sap_system, stale_at: nil)

    stale_at = DateTime.utc_now()

    event = %SapSystemDataMarkedStale{
      sap_system_id: sap_system_id,
      stale_at: stale_at
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    sap_system = Repo.get!(SapSystemReadModel, sap_system_id)

    assert sap_system.stale_at == stale_at

    assert_broadcast(
      "sap_system_stale_changed",
      %{
        id: ^sap_system_id,
        stale_at: ^stale_at
      },
      1000
    )
  end

  test "should mark SAP system data as fresh when SapSystemDataMarkedInSync event is received" do
    %{id: sap_system_id} = insert(:sap_system, stale_at: DateTime.utc_now())

    event = %SapSystemDataMarkedInSync{
      sap_system_id: sap_system_id
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    sap_system = Repo.get!(SapSystemReadModel, sap_system_id)

    assert sap_system.stale_at == nil

    assert_broadcast(
      "sap_system_stale_changed",
      %{
        id: ^sap_system_id,
        stale_at: nil
      },
      1000
    )
  end

  test "should ignore SapSystemDataMarkedStale when the SAP system has no read model" do
    sap_system_id = UUID.uuid4()

    event = %SapSystemDataMarkedStale{
      sap_system_id: sap_system_id,
      stale_at: DateTime.utc_now()
    }

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    assert nil == Repo.get(SapSystemReadModel, sap_system_id)
    refute_broadcast "sap_system_stale_changed", _, 100
  end

  test "should ignore SapSystemDataMarkedInSync when the SAP system has no read model" do
    sap_system_id = UUID.uuid4()

    event = %SapSystemDataMarkedInSync{sap_system_id: sap_system_id}

    ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

    assert nil == Repo.get(SapSystemReadModel, sap_system_id)
    refute_broadcast "sap_system_stale_changed", _, 100
  end

  describe "health details" do
    test "should update health details database_health and broadcast when SapSystemDatabaseHealthChanged event changes database_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              database_health: build(:health_value_details, value: :passing),
              instances_health: build(:health_value_details, value: :passing)
            )
        )

      event =
        build(:sap_system_database_health_changed_event,
          sap_system_id: sap_system_id,
          database_health: :critical
        )

      ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               database_health: %HealthValueDetails{value: :critical, reason: ""}
             } = health_details

      assert_broadcast(
        "sap_system_health_details_changed",
        %{
          id: ^sap_system_id,
          health_details: %{
            database_health: %{value: :critical}
          }
        },
        1000
      )
    end

    test "should update instances_health and broadcast when ApplicationInstanceRegistered event changes instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              database_health: build(:health_value_details, value: :passing),
              instances_health: build(:health_value_details, value: :unknown)
            )
        )

      event =
        build(:application_instance_registered_event,
          sap_system_id: sap_system_id,
          status: Status.green()
        )

      ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :passing, reason: ""}
             } = health_details

      assert_broadcast(
        "sap_system_health_details_changed",
        %{
          id: ^sap_system_id,
          health_details: %{
            instances_health: %{value: :passing}
          }
        },
        1000
      )
    end

    test "should not broadcast sap_system_health_details_changed when ApplicationInstanceRegistered event does not change instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              instances_health: build(:health_value_details, value: :critical)
            )
        )

      insert(:application_instance,
        sap_system_id: sap_system_id,
        instance_number: "01",
        status: Status.red()
      )

      event =
        build(:application_instance_registered_event,
          sap_system_id: sap_system_id,
          instance_number: "02",
          status: Enum.random([Status.green(), Status.yellow(), Status.red()])
        )

      ProjectorTestHelper.project(SapSystemProjector, event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :critical, reason: ""}
             } = health_details

      refute_broadcast("sap_system_health_details_changed", %{}, 500)
    end

    test "should update instances_health and broadcast when ApplicationInstanceStatusChanged event changes instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              database_health: build(:health_value_details, value: :passing),
              instances_health: build(:health_value_details, value: :unknown)
            )
        )

      %{host_id: host_id, instance_number: instance_number} =
        insert(:application_instance,
          sap_system_id: sap_system_id,
          status: Status.green()
        )

      status_event =
        build(:application_instance_status_changed_event,
          sap_system_id: sap_system_id,
          host_id: host_id,
          instance_number: instance_number,
          status: Status.red()
        )

      ProjectorTestHelper.project(SapSystemProjector, status_event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :critical, reason: ""}
             } = health_details

      assert_broadcast(
        "sap_system_health_details_changed",
        %{
          id: ^sap_system_id,
          health_details: %{
            instances_health: %{value: :critical}
          }
        },
        1000
      )
    end

    test "should not broadcast sap_system_health_details_changed when ApplicationInstanceStatusChanged event does not change instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              instances_health: build(:health_value_details, value: :critical)
            )
        )

      insert(:application_instance,
        sap_system_id: sap_system_id,
        instance_number: "01",
        status: Status.red()
      )

      %{host_id: host_id, instance_number: instance_number} =
        insert(:application_instance,
          sap_system_id: sap_system_id,
          instance_number: "02",
          status: Enum.random([Status.green(), Status.yellow()])
        )

      non_critical_status = Enum.random([Status.green(), Status.yellow()])

      status_event =
        build(:application_instance_status_changed_event,
          sap_system_id: sap_system_id,
          host_id: host_id,
          instance_number: instance_number,
          status: non_critical_status
        )

      ProjectorTestHelper.project(SapSystemProjector, status_event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :critical, reason: ""}
             } = health_details

      refute_broadcast("sap_system_health_details_changed", %{}, 500)
    end

    test "should update instances_health and broadcast when ApplicationInstanceDeregistered event changes instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              database_health: build(:health_value_details, value: :passing),
              instances_health: build(:health_value_details, value: :passing)
            )
        )

      %{host_id: host_id, instance_number: instance_number} =
        insert(:application_instance,
          sap_system_id: sap_system_id,
          status: Status.green()
        )

      deregistered_event =
        build(:application_instance_deregistered_event,
          sap_system_id: sap_system_id,
          host_id: host_id,
          instance_number: instance_number
        )

      ProjectorTestHelper.project(SapSystemProjector, deregistered_event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :unknown, reason: ""}
             } = health_details

      assert_broadcast(
        "sap_system_health_details_changed",
        %{
          id: ^sap_system_id,
          health_details: %{
            instances_health: %{value: :unknown}
          }
        },
        1000
      )
    end

    test "should not broadcast sap_system_health_details_changed when ApplicationInstanceDeregistered event does not change instances_health" do
      %{id: sap_system_id} =
        insert(:sap_system,
          health_details:
            build(:sap_system_health_details_projection,
              instances_health: build(:health_value_details, value: :critical)
            )
        )

      insert(:application_instance,
        sap_system_id: sap_system_id,
        instance_number: "01",
        status: Status.red()
      )

      %{host_id: host_id, instance_number: instance_number} =
        insert(:application_instance,
          sap_system_id: sap_system_id,
          instance_number: "02",
          status: Enum.random([Status.green(), Status.yellow()])
        )

      deregistered_event =
        build(:application_instance_deregistered_event,
          sap_system_id: sap_system_id,
          host_id: host_id,
          instance_number: instance_number
        )

      ProjectorTestHelper.project(SapSystemProjector, deregistered_event, "sap_system_projector")

      %{health_details: health_details} = Repo.get!(SapSystemReadModel, sap_system_id)

      assert %SapSystemHealthDetails{
               instances_health: %HealthValueDetails{value: :critical, reason: ""}
             } = health_details

      refute_broadcast("sap_system_health_details_changed", %{}, 500)
    end
  end
end
