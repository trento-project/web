# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Checks.Enums.TargetType do
  @moduledoc """
  Type that represents the targets of the checks: hosts and clusters.
  """

  use Trento.Support.Enum, values: [:cluster, :host]

  def from_string("cluster"), do: cluster()
  def from_string("host"), do: host()
  def from_string(_), do: nil

  def to_string(cluster()), do: "cluster"
  def to_string(host()), do: "host"
  def to_string(_), do: nil
end
