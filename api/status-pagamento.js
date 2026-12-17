export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { id } = req.query;
  const token = process.env.MP_ACCESS_TOKEN;

  if (!id) {
    return res.status(400).json({ error: 'ID do pagamento não informado' });
  }

  if (!token) {
    return res.status(500).json({ error: 'MP_ACCESS_TOKEN não configurado na Vercel' });
  }

  try {
    const response = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: 'Erro ao consultar pagamento',
        details: data
      });
    }

    return res.status(200).json({
      id: data.id,
      status: data.status,
      status_detail: data.status_detail
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Erro interno ao verificar status',
      message: error.message
    });
  }
}
