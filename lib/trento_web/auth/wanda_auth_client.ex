# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Auth.WandaAuthClient do
  @moduledoc """
  In-process `WandaWeb.Auth.Client.AuthClient` implementation used by the embedded wanda.

  It validates the tokens with the same logic exposed by the token introspection endpoint,
  without performing any HTTP request.
  """

  @behaviour WandaWeb.Auth.Client.AuthClient

  alias TrentoWeb.Auth.Tokens

  @impl true
  def introspect_token(token) do
    case Tokens.introspect(token) do
      %{"active" => true, "sub" => sub, "abilities" => abilities} when is_list(abilities) ->
        {:ok,
         %{
           active: true,
           sub: sub,
           abilities: Enum.map(abilities, &%{name: &1["name"], resource: &1["resource"]})
         }}

      _ ->
        {:error, :inactive_token}
    end
  end
end
