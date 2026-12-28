# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Hosts.PolicyTest do
  use ExUnit.Case

  alias Trento.Abilities.Ability
  alias Trento.Hosts.Policy
  alias Trento.Hosts.Projections.HostReadModel
  alias Trento.Users.User

  test "should allow select_checks action if the user has all:host_checks_selection ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "host_checks_selection"}]}

    assert Policy.authorize(:select_checks, user, HostReadModel)
  end

  test "should disallow select_checks action if the user does not have all:host_checks_selection ability" do
    user = %User{abilities: []}

    refute Policy.authorize(:select_checks, user, HostReadModel)
  end

  test "should allow request_checks_execution action if the user has all:host_checks_execution ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "host_checks_execution"}]}

    assert Policy.authorize(:request_checks_execution, user, HostReadModel)
  end

  test "should allow request_checks_execution action if the user has all:all ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "all"}]}

    assert Policy.authorize(:request_checks_execution, user, HostReadModel)
  end

  test "should not allow request_checks_execution action if the user does not have the all:host_checks_execution ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "other_resource"}]}

    refute Policy.authorize(:request_checks_execution, user, HostReadModel)
  end

  test "should allow delete action if the user has cleanup:host ability" do
    user = %User{abilities: [%Ability{name: "cleanup", resource: "host"}]}

    assert Policy.authorize(:delete, user, HostReadModel)
  end

  test "should allow delete action if the user has all:all ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "all"}]}

    assert Policy.authorize(:delete, user, HostReadModel)
  end

  test "should disallow delete action if the user does not have cleanup:host ability" do
    user = %User{abilities: []}

    refute Policy.authorize(:delete, user, HostReadModel)
  end

  describe "request_operation" do
    for operation <- [:saptune_solution_apply, :saptune_solution_change, :reboot] do
      @operation operation

      test "should allow #{operation} operation if the user has #{operation}:host ability" do
        user = %User{abilities: [%Ability{name: Atom.to_string(@operation), resource: "host"}]}

        assert Policy.authorize(@operation, user, HostReadModel)
      end

      test "should allow #{operation} operation if the user has all:all ability" do
        user = %User{abilities: [%Ability{name: "all", resource: "all"}]}

        assert Policy.authorize(@operation, user, HostReadModel)
      end

      test "should allow #{operation} operation if the user has operation:all ability" do
        user = %User{abilities: [%Ability{name: "operation", resource: "all"}]}

        assert Policy.authorize(@operation, user, HostReadModel)
      end

      test "should disallow #{operation} operation if the user does not have #{operation}:host ability" do
        user = %User{abilities: []}

        refute Policy.authorize(@operation, user, HostReadModel)
      end
    end

    test "should allow saptune_solution operation if the user has both saptune_solution_apply:host and saptune_solution_change:host abilities" do
      user = %User{
        abilities: [
          %Ability{name: "saptune_solution_apply", resource: "host"},
          %Ability{name: "saptune_solution_change", resource: "host"}
        ]
      }

      assert Policy.authorize(:saptune_solution, user, HostReadModel)
    end

    test "should allow saptune_solution operation if the user has operation:all ability" do
      user = %User{abilities: [%Ability{name: "operation", resource: "all"}]}

      assert Policy.authorize(:saptune_solution, user, HostReadModel)
    end

    test "should disallow saptune_solution operation if the user is missing one of the abilities" do
      for ability <- ["saptune_solution_apply", "saptune_solution_change"] do
        user = %User{abilities: [%Ability{name: ability, resource: "host"}]}

        refute Policy.authorize(:saptune_solution, user, HostReadModel)
      end
    end
  end

  test "should allow unguarded actions" do
    user = %User{abilities: []}

    Enum.each([:list], fn action ->
      assert Policy.authorize(action, user, HostReadModel)
    end)
  end

  test "should allow update_checks_schedule action with the all:host_checks_frequency ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "host_checks_frequency"}]}

    assert Policy.authorize(:update_checks_schedule, user, HostReadModel)
  end

  test "should allow update_checks_schedule action with the all:all ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "all"}]}

    assert Policy.authorize(:update_checks_schedule, user, HostReadModel)
  end

  test "should not allow update_checks_schedule action without the all:host_checks_frequency ability" do
    user = %User{abilities: []}

    refute Policy.authorize(:update_checks_schedule, user, HostReadModel)
  end

  test "should allow delete_checks_schedule action with the all:host_checks_frequency ability" do
    user = %User{abilities: [%Ability{name: "all", resource: "host_checks_frequency"}]}

    assert Policy.authorize(:delete_checks_schedule, user, HostReadModel)
  end

  test "should not allow delete_checks_schedule action without the all:host_checks_frequency ability" do
    refute Policy.authorize(:delete_checks_schedule, %User{abilities: []}, HostReadModel)
  end

  test "should allow get_checks_schedule action without abilities" do
    assert Policy.authorize(:get_checks_schedule, %User{abilities: []}, HostReadModel)
  end
end
