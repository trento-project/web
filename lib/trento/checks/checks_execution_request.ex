# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Checks.ChecksExecutionRequest do
  @moduledoc """
  When the periodic checks of a host or cluster were last requested.
  """

  use Ecto.Schema

  require Trento.Checks.Enums.TargetType, as: TargetType

  @type t :: %__MODULE__{}

  @primary_key false
  schema "checks_execution_requests" do
    field :target_id, :binary_id, primary_key: true
    field :target_type, Ecto.Enum, values: TargetType.values(), primary_key: true
    field :last_requested_at, :utc_datetime_usec

    timestamps(type: :utc_datetime_usec)
  end
end
