# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Plugs.EmbeddedWandaPlugTest do
  @moduledoc false
  use TrentoWeb.ConnCase, async: false

  import Mox

  alias TrentoWeb.TokensCase

  test "should serve the wanda catalog from the web endpoint", %{conn: conn} do
    response =
      conn
      |> put_req_header("accept", "application/json")
      |> get("/api/v1/checks/catalog")
      |> json_response(200)

    assert %{"items" => [_ | _]} = response
  end

  test "should answer with the wanda not found response for unknown wanda routes", %{conn: conn} do
    conn
    |> put_req_header("accept", "application/json")
    |> get("/api/v1/checks/unknown/route")
    |> json_response(404)
  end

  test "should serve wanda routes without any CORS handling", %{conn: conn} do
    conn =
      conn
      |> put_req_header("accept", "application/json")
      |> put_req_header("origin", "http://another-origin.example")
      |> get("/api/v1/checks/catalog")

    assert json_response(conn, 200)
    assert get_resp_header(conn, "access-control-allow-origin") == []
  end

  test "should not take over the web routes", %{conn: conn} do
    conn
    |> put_req_header("accept", "application/json")
    |> get("/api/healthz")
    |> json_response(200)
  end

  describe "authentication" do
    setup do
      previous = Application.fetch_env!(:wanda, :token_authentication_enabled)
      Application.put_env(:wanda, :token_authentication_enabled, true)
      on_exit(fn -> Application.put_env(:wanda, :token_authentication_enabled, previous) end)

      stub(Joken.CurrentTime.Mock, :current_time, fn -> 1_671_715_992 end)

      :ok
    end

    test "should reject requests without a token", %{conn: conn} do
      conn
      |> put_req_header("accept", "application/json")
      |> get("/api/v1/checks/catalog")
      |> json_response(401)
    end

    test "should reject requests with an invalid token", %{conn: conn} do
      conn
      |> put_req_header("accept", "application/json")
      |> put_req_header("authorization", "Bearer #{TokensCase.token(:malformed)}")
      |> get("/api/v1/checks/catalog")
      |> json_response(401)
    end

    test "should reject requests with an expired token", %{conn: conn} do
      conn
      |> put_req_header("accept", "application/json")
      |> put_req_header("authorization", "Bearer #{TokensCase.token(:expired_access_token)}")
      |> get("/api/v1/checks/catalog")
      |> json_response(401)
    end

    test "should accept requests with a valid access token", %{conn: conn} do
      {token, _} = TokensCase.valid_user_bound_access_token()

      conn
      |> put_req_header("accept", "application/json")
      |> put_req_header("authorization", "Bearer #{token}")
      |> get("/api/v1/checks/catalog")
      |> json_response(200)
    end

    test "should make the authenticated user available to the endpoint", %{conn: conn} do
      {token, %{"sub" => user_id}} = TokensCase.valid_user_bound_access_token()

      conn =
        conn
        |> put_req_header("accept", "application/json")
        |> put_req_header("authorization", "Bearer #{token}")
        |> get("/api/v1/checks/catalog")

      assert %{"user_id" => ^user_id} = Pow.Plug.current_user(conn)
    end

    test "should accept requests with a valid personal access token", %{conn: conn} do
      {token, _} = TokensCase.valid_pat()

      conn
      |> put_req_header("accept", "application/json")
      |> put_req_header("authorization", "Bearer #{token}")
      |> get("/api/v1/checks/catalog")
      |> json_response(200)
    end
  end
end
