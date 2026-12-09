# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Hosts.Services.HealthService do
  @moduledoc """
  Provides Host health related functions.
  """

  require Trento.Enums.Health, as: Health
  require Trento.SoftwareUpdates.Enums.SoftwareUpdatesHealth, as: SoftwareUpdatesHealth

  @spec filter_participating_health_details(struct() | map() | nil) :: map() | nil
  def filter_participating_health_details(nil), do: nil

  def filter_participating_health_details(health_details) when is_struct(health_details) do
    health_details
    |> Map.from_struct()
    |> filter_participating_health_details()
  end

  def filter_participating_health_details(health_details) when is_map(health_details) do
    health_details
    |> Enum.filter(&participating_health_component?/1)
    |> Map.new()
  end

  defp participating_health_component?({_key, nil}), do: false

  defp participating_health_component?({key, %{value: value} = details}) do
    reason = Map.get(details, :reason, "")
    participating_health_value?(key, value, reason)
  end

  defp participating_health_component?({key, value}) when is_atom(value) do
    participating_health_value?(key, value, "")
  end

  defp participating_health_component?(_), do: false

  defp participating_health_value?(key, Health.unknown(), _reason)
       when key in [:checks_health, :saptune_health],
       do: false

  defp participating_health_value?(
         :software_updates_discovery_health,
         SoftwareUpdatesHealth.not_set(),
         _reason
       ),
       do: false

  defp participating_health_value?(
         :software_updates_discovery_health,
         Health.unknown(),
         "not_set"
       ),
       do: false

  defp participating_health_value?(_key, _value, _reason),
    do: true
end
