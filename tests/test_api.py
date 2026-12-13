from fastapi.testclient import TestClient
from api.main import app


cliente = TestClient(app)


def test_meta():
    respuesta = cliente.get("/api/meta")
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["periodos"]
    assert cuerpo["ultimo_periodo"]
    assert cuerpo["MAE"] > 0
    assert cuerpo["MAPE"] > 0


def test_municipios_girona():
    respuesta = cliente.get("/api/municipios")
    assert respuesta.status_code == 200
    girona = next(m for m in respuesta.json() if m["codigo"] == "17079")
    assert girona["nombre"] == "Girona"
    assert girona["lat"] is not None
    assert girona["lon"] is not None


def test_mapa_ultimo_periodo():
    meta = cliente.get("/api/meta").json()
    respuesta = cliente.get("/api/mapa", params={"periodo": meta["ultimo_periodo"]})
    assert respuesta.status_code == 200
    assert any(fila["codigo"] == "17079" for fila in respuesta.json())


def test_detalle_girona():
    respuesta = cliente.get("/api/municipios/17079")
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["nombre"] == "Girona"
    assert cuerpo["serie"]
    assert cuerpo["fiabilidad"]["trimestres_publicados"] >= 8
    assert len(cuerpo["estimacion"]) == 2


def test_detalle_inexistente():
    respuesta = cliente.get("/api/municipios/99999")
    assert respuesta.status_code == 404
