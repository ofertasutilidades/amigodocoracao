export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'MP_ACCESS_TOKEN não configurado na Vercel' });
  }

  try {
    const {
      nome,
      email,
      cpf,
      endereco,
      cor,
      itens,
      quantidadeTotal,
      valorTotal
    } = req.body;

    // Preço unitário fixo no servidor para evitar adulteração no front-end
    const PRECO_UNITARIO = 15.99;

    // Calcula a quantidade total seja por array de itens ou campo direto
    let qtd = Number(quantidadeTotal) || 1;
    let descricaoItens = cor ? `Mochila Pet Astronauta - ${cor}` : 'Mochila Pet Astronauta';

    if (Array.isArray(itens) && itens.length > 0) {
      qtd = itens.reduce((acc, item) => acc + (Number(item.quantidade) || 0), 0);
      descricaoItens = itens
        .filter(item => Number(item.quantidade) > 0)
        .map(item => `${item.quantidade}x ${item.cor}`)
        .join(', ');
    }

    if (qtd < 1) {
      return res.status(400).json({ error: 'Selecione pelo menos 1 unidade.' });
    }

    const totalCalculado = Number((qtd * PRECO_UNITARIO).toFixed(2));
    const cpfLimpo = String(cpf || '').replace(/\D/g, '');
    const nomeLimpo = String(nome || 'Cliente').trim();
    const primeiroNome = nomeLimpo.split(' ')[0];
    const sobrenome = nomeLimpo.split(' ').slice(1).join(' ') || 'Cliente';

    const response = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`
      },
      body: JSON.stringify({
        transaction_amount: totalCalculado,
        description: `Mochila Pet Astronauta (${descricaoItens}) | Frete Grátis`,
        payment_method_id: 'pix',
        payer: {
          email: email || 'amigosdocoracao@terra.com.br',
          first_name: primeiroNome,
          last_name: sobrenome,
          identification: {
            type: 'CPF',
            number: cpfLimpo
          }
        },
        metadata: {
          endereco_entrega: endereco || '',
          itens_pedido: descricaoItens,
          quantidade_total: qtd
        },
        additional_info: {
          items: [
            {
              title: `Bolsa Mochila Pet Astronauta (${descricaoItens})`,
              quantity: qtd,
              unit_price: PRECO_UNITARIO
            }
          ]
        }
      })
    });

    const data = await response.json();

    if (!response.ok || !data.id) {
      return res.status(400).json({
        error: 'Erro ao gerar cobrança PIX no Mercado Pago',
        details: data
      });
    }

    return res.status(200).json({
      id: data.id,
      status: data.status,
      valor_total: totalCalculado,
      qr_code: data.point_of_interaction?.transaction_data?.qr_code,
      qr_code_base64: data.point_of_interaction?.transaction_data?.qr_code_base64
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Erro interno no servidor',
      message: error.message
    });
  }
}
