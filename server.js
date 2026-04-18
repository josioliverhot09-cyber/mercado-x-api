require("dotenv").config();
const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

// ================= CONFIG =================
const CLIENT_ID = process.env.ELITEPAY_CLIENT_ID;
const CLIENT_SECRET = process.env.ELITEPAY_CLIENT_SECRET;
const PORT = process.env.PORT || 3000;

// ================= BANCO (MEMÓRIA) =================
let pedidos = [];

// ================= HOME =================
app.get("/", (req, res) => {
  res.send("🚀 API Pix rodando");
});

// ================= GERAR PIX =================
app.post("/gerar-pix", async (req, res) => {
  try {
    const { valor } = req.body;

    if (!valor) {
      return res.status(400).json({ erro: "Valor obrigatório" });
    }

    const response = await axios.post(
      "https://api.elitepaybr.com/api/v1/deposit",
      {
        amount: Number(valor),
        description: "Compra no site",
        payerName: "Cliente Teste",
        payerDocument: "11144477735"
      },
      {
        headers: {
          "x-client-id": CLIENT_ID,
          "x-client-secret": CLIENT_SECRET,
          "Content-Type": "application/json"
        }
      }
    );

    const raw = response.data;
    console.log("💰 RESPOSTA PIX:", raw);

    const data = raw.data || raw;

    const pix =
      data.pixCode ||
      data.qr_code ||
      data.qrCode ||
      data.payload ||
      data.copyPaste ||
      data.pix;

    const id =
      data.id ||
      data.transactionId ||
      raw.id;

    if (!pix || !id) {
      return res.status(500).json({
        erro: "Pix não encontrado",
        resposta: raw
      });
    }

    // salva pedido
    pedidos.push({
      id,
      valor,
      status: "pending",
      criadoEm: new Date()
    });

    res.json({ id, pix });

  } catch (err) {
    console.error("❌ ERRO PIX:", err.response?.data || err.message);

    res.status(500).json({
      erro: "Erro ao gerar Pix",
      detalhe: err.response?.data || err.message
    });
  }
});

// ================= WEBHOOK =================
app.post("/webhook", (req, res) => {
  try {
    console.log("📩 WEBHOOK RECEBIDO:", req.body);

    const id = req.body.transactionId;
    const status = req.body.status;

    const pedido = pedidos.find(p => p.id == id);

    if (pedido) {
      pedido.status = status === "aprovado" ? "paid" : status;
      pedido.pagoEm = new Date();

      console.log("✅ Pedido atualizado:", pedido);
    } else {
      console.log("⚠️ Pedido não encontrado:", id);
    }

    res.sendStatus(200);

  } catch (err) {
    console.error("❌ ERRO WEBHOOK:", err);
    res.sendStatus(500);
  }
});

// ================= CONSULTAR STATUS LOCAL =================
app.get("/status/:id", (req, res) => {
  const pedido = pedidos.find(p => p.id == req.params.id);

  if (!pedido) {
    return res.status(404).json({ erro: "Pedido não encontrado" });
  }

  res.json({
    status: pedido.status
  });
});

// ================= LISTAR PEDIDOS =================
app.get("/pedidos", (req, res) => {
  res.json(pedidos);
});

// ================= START =================
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});