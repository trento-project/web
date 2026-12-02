# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Auth.WandaAuthClientTest do
  @moduledoc false
  use Trento.DataCase, async: true

  import Mox

  alias TrentoWeb.Auth.WandaAuthClient
  alias TrentoWeb.TokensCase

  setup do
    stub(Joken.CurrentTime.Mock, :current_time, fn -> 1_671_715_992 end)

    :ok
  end

  for type <- TokensCase.token_types() do
    @token_type type

    test "should not accept an inactive token: #{type}" do
      assert {:error, :inactive_token} =
               @token_type |> TokensCase.token() |> WandaAuthClient.introspect_token()
    end
  end

  test "should introspect an active access token" do
    {token, %{"sub" => user_id}} = TokensCase.valid_user_bound_access_token()

    assert {:ok, %{active: true, sub: ^user_id, abilities: abilities}} =
             WandaAuthClient.introspect_token(token)

    assert is_list(abilities)
  end

  test "should introspect an active personal access token" do
    {token, _} = TokensCase.valid_pat()

    assert {:ok, %{active: true, sub: _, abilities: abilities}} =
             WandaAuthClient.introspect_token(token)

    assert is_list(abilities)
  end
end
