# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Clusters.Services.HealthService do
  @moduledoc """
  Provides Cluster health related functions.
  """

  require Trento.Enums.Health, as: Health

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

  defp participating_health_component?({key, %{value: value}}) do
    participating_health_value?(key, value)
  end

  defp participating_health_component?({key, value}) when is_atom(value) do
    participating_health_value?(key, value)
  end

  defp participating_health_component?(_), do: false

  defp participating_health_value?(key, Health.unknown())
       when key in [:checks_health, :sbd_health],
       do: false

  defp participating_health_value?(_key, _value),
    do: true
end
