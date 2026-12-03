# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Commanded.Gen do
  @moduledoc """
  Additional behaviour callbacks for Commanded application in Trento.
  """

  @callback aggregate_state(
              aggregate_module :: module(),
              aggregate_uuid :: String.t(),
              timeout :: timeout()
            ) :: struct() | nil
end
