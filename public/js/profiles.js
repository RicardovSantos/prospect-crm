/* ====================================================================
   PERFIS PROFISSIONAIS
   profileMessages[id].first  = 4 mensagens de prospecção
   profileMessages[id].follow = 3 mensagens de follow-up
   profileMessages[id].reply  = 4 mensagens quando cliente demonstra interesse
   ==================================================================== */

const PROFILES = [
  { id:"webdev",        name:"Desenvolvedor Web",        icon:"💻", desc:"Sites e landing pages" },
  { id:"vendas",        name:"Executivo de Vendas",       icon:"💳", desc:"Máquinas de crédito e soluções financeiras" },
  { id:"advogado",      name:"Advogado",                  icon:"⚖️", desc:"Serviços jurídicos e consultoria legal" },
  { id:"consultor",     name:"Consultor Empresarial",     icon:"🎯", desc:"Consultoria de negócios e gestão" },
  { id:"corretor",      name:"Corretor de Imóveis",       icon:"🏠", desc:"Compra, venda e locação de imóveis" },
  { id:"seguros",       name:"Agente de Seguros",         icon:"🛡️", desc:"Seguros auto, vida, saúde e empresarial" },
  { id:"representante", name:"Representante Comercial",   icon:"🤝", desc:"Vendas B2B de produtos e serviços" },
  { id:"contador",      name:"Contador",                  icon:"📊", desc:"Contabilidade e assessoria fiscal" },
];

const profileMessages = {

/* ================================================================
   💻 DESENVOLVEDOR WEB
   ================================================================ */
webdev: {
  first: [
    {
      id:"wd-p1", title:"Observação específica", angle:"equilibrada · mais usada",
      body:`{Olá|Oi}, {nome}. {Tudo bem?|Como vai?}

{Encontrei|Vi} a {negocio} {aqui no Google|pelo Maps} e o trabalho de vocês chamou minha atenção. {Só senti falta de|Notei só que faltava} uma página própria, para que quem pesquisa o {serviço|produto} de vocês {caia direto em vocês|te encontre}, e não {no concorrente|em outro lugar}.

{Trabalho|Sou especialista} com {criação de sites e landing pages|presença digital} para {negócios como o seu|pequenos negócios da região}.

{Não quero te vender nada agora.|Sem compromisso nenhum.} {Queria só te mostrar|Posso te mostrar}, sem custo, uma ideia de como ficaria uma página da {negocio}.

{Posso te enviar?|Faz sentido te mostrar?} Se não fizer sentido, é só me dizer.`
    },
    {
      id:"wd-p2", title:"O cliente que ele perde", angle:"foco na dor",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {pelo Google|aqui no Maps} e fiquei com uma impressão: vocês têm um {bom trabalho|serviço de qualidade}, mas quem procura {esse serviço|por vocês} na internet {hoje pode estar|pode acabar} caindo no concorrente, só porque ele tem uma página e vocês ainda não.

{Trabalho|Sou especialista} com sites e landing pages {para resolver exatamente isso|exatamente para resolver esse problema}.

{Posso te mostrar|Posso apresentar}, sem custo, como uma página da {negocio} {ajudaria|poderia ajudar} a {capturar esse cliente|segurar esse cliente}? Se não for para agora, sem problema.`
    },
    {
      id:"wd-p3", title:"Confiança e segurança", angle:"para o desconfiado",
      body:`{Olá|Oi}, {nome}. {Tudo bem?|Como vai?}

{Encontrei|Vi} a {negocio} no Google e {acredito que|vejo que} dá para fortalecer bastante a presença de vocês na internet. {Trabalho|Sou especialista} com {criação de sites|presença digital} para negócios locais.

Para você ter segurança de com quem está falando: trabalhamos com prazo combinado ({se atrasar, você ganha 10% de desconto|atraso gera desconto automático}) e 30 dias de suporte depois de entregar.

{Posso te preparar|Posso te mostrar} uma ideia de página da {negocio}, sem custo? Você {olha com calma e decide|decide sem compromisso}. {Topa que eu mostre?|Faz sentido?}`
    },
    {
      id:"wd-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

A {negocio} já tem um site ou uma página própria para {mandar|enviar} para os clientes quando {pedem|perguntam}?

Pergunto porque {trabalho com isso|sou especialista nisso}. {Crio|Trabalho com} sites e landing pages para {pequenos negócios da região|negócios locais}. Se ainda não tiver, posso te mostrar {de graça|sem custo} uma ideia de como ficaria. {Você não decide nada hoje.|Sem compromisso.}

{Faz sentido eu te enviar?|Posso te mostrar?}`
    }
  ],
  follow: [
    {
      id:"wd-f1", title:"Lembrete leve", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a correria do dia a dia engole as mensagens.|Sei que o dia a dia é corrido.} {Só não queria que essa passasse batida.|Queria só deixar a porta aberta.} A ideia da página da {negocio} continua {de pé|disponível}, sem custo e sem compromisso.

Se quiser ver, {é só me dar um sinal|é só me chamar}. Se não for o momento, sem problema {nenhum|algum}. {Te desejo muito sucesso de qualquer forma.|Boa sorte nos negócios!} 🙏🏼`
    },
    {
      id:"wd-f2", title:"Curiosidade / Valor", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado rápido.

Quando alguém pesquisa "{serviço|serviços}" no Google, os primeiros resultados são de quem tem site próprio. {Negócios que|Quem} só {têm redes sociais ficam para trás|depende de rede social perde espaço} na busca orgânica.

A {negocio} pode mudar isso com uma página bem feita. {Ainda tenho disponível|Ainda posso preparar} uma prévia personalizada para vocês, sem custo.

{Topa uma olhada?|Quer ver como ficaria?}`
    },
    {
      id:"wd-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Garanto que} essa é minha última mensagem.

{Só queria deixar registrado:|Só registrando:} a ideia da página da {negocio} continua {de pé|disponível} se um dia precisar. {As condições que|O valor que} posso oferecer {não são as mesmas para todo mundo.|são exclusivas para quem eu prospecto diretamente.}

{Quando for o momento, pode me chamar aqui mesmo.|É só me chamar quando fizer sentido.} {Boa sorte nos negócios!|Sucesso pra vocês!} 🙌`
    }
  ],
  reply: [
    {
      id:"wd-r1", title:"Projeto especial · condições exclusivas", angle:"exclusividade",
      body:`Ótimo, {nome}. 🎉

{Tenho|Estou com} um projeto {especial|exclusivo} de presença digital voltado para pequenos empreendedores da região. {Estou selecionando|Estou escolhendo} alguns perfis para participar com condições especiais, porque {acredito que|todo negócio local merece} {estar no digital|aparecer nas pesquisas do Google}.

Aqui vai um modelo parecido com o que farei para a {negocio}.

Este é um modelo — a versão final fica {ainda mais personalizada|totalmente personalizada} com a identidade da sua marca: logo, paleta de cores, textos, imagens e as seções que você escolher.

{Incluído|Já incluso}: botão flutuante do WhatsApp para contato direto.

{Me diz o que achou|O que achou}? Qualquer dúvida, pode me chamar!`
    },
    {
      id:"wd-r2", title:"Resultado de quem já fez", angle:"prova social",
      body:`{nome}, antes de te mostrar o modelo, deixa eu te dar um contexto rápido.

{Fiz o site de um negócio aqui na região.|Trabalhei com um cliente aqui perto.} No primeiro mês, {o dono recebeu|eles receberam} contatos diretos pelo WhatsApp do site, sem investir nada em anúncio.

Por quê? Porque quando alguém pesquisa "{serviço|produto} em {bairro}" no Google, quem tem página própria aparece na frente. E quem aparece na frente, conquista o cliente.

A {negocio} pode ser a próxima.

{Quer ver como ficaria?|Posso te mostrar?} 💡`
    },
    {
      id:"wd-r3", title:"Os clientes invisíveis", angle:"dor invisível",
      body:`{nome}, vou ser {direto|direta} com você.

Toda vez que alguém pesquisa "{serviço|produto} perto de mim" e a {negocio} não aparece, essa pessoa vai direto para a concorrência. Não porque o trabalho deles é melhor — só porque eles {existem no digital|aparecem online}.

Isso acontece {dezenas de vezes|várias vezes} por semana. São clientes que nunca chegaram a te conhecer.

Um site simples, bem feito, com seu WhatsApp linkado, muda esse jogo {completamente|por inteiro}. É exatamente isso que estou propondo para a {negocio}.

{Posso te mostrar como ficaria?|Quer ver?}`
    },
    {
      id:"wd-r4", title:"O que está incluso · próximos passos", angle:"proposta clara",
      body:`{nome}, o projeto tem {vagas limitadas|vagas por região} — {mantemos assim para|assim} garantir {qualidade e|} prazo de entrega para cada cliente.

Para {negocio}, está incluso:

• Página com seus serviços, fotos e informações
• Botão do WhatsApp para contato direto
• Configuração básica para aparecer no Google
• 30 dias de suporte após a entrega

Prazo combinado: {se atrasar, você ganha 10% de desconto automaticamente.|atraso = desconto automático.}

Me confirma o interesse e te explico os próximos passos. {São simples, e pode ser|Pode ser} ainda {essa semana|nos próximos dias}.`
    }
  ]
},

/* ================================================================
   💳 EXECUTIVO DE VENDAS (Máquinas de crédito)
   ================================================================ */
vendas: {
  first: [
    {
      id:"vd-p1", title:"Já aceita no cartão?", angle:"pergunta direta · alta resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e queria fazer uma pergunta rápida: vocês {já aceitam cartão|já trabalham com máquina de cartão} com as melhores taxas da região?

Pergunto porque {trabalho com soluções de pagamento|represento uma fintech} e {muitos negócios da região estão pagando mais do que deveriam|a maioria dos comerciantes que visito está pagando taxas acima do mercado}.

{Não precisa decidir nada hoje.|Sem compromisso nenhum.} {Posso te mostrar uma simulação|Posso te apresentar uma comparação} {de graça|sem custo} — você vê o quanto pode {economizar|ganhar} por mês.

{Faz sentido eu te mostrar?|Posso te enviar os números?}`
    },
    {
      id:"vd-p2", title:"A taxa que come a margem", angle:"foco na dor · concorrente",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Vi|Encontrei} a {negocio} {no Google|pelo Maps} e queria te contar algo que {muitos donos de negócio|a maioria dos comerciantes} não sabe.

{A maioria das operadoras cobra|As taxas padrão cobram} entre 2,5% e 4% por transação no crédito. Com a solução que trabalho, {essa taxa cai significativamente|você paga muito menos} — e a diferença {vai direto pro seu bolso|fica no caixa do seu negócio}.

{Posso te mostrar uma simulação rápida|Posso fazer uma comparação} com o que você paga hoje? {Sem compromisso.|Sem te custar nada.} {Faz sentido?|Topa ver os números?}`
    },
    {
      id:"vd-p3", title:"Sem mensalidade · sem fidelidade", angle:"benefício principal",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{Encontrei|Vi} a {negocio} {aqui no Google|pelo Maps} e queria compartilhar algo rápido.

{Trabalho com|Represento} uma solução de pagamento que está {ganhando bastante espaço|crescendo muito} entre os comerciantes da região: {sem mensalidade fixa, sem fidelidade|sem taxa mensal, sem contrato de fidelidade} e com taxas {bem abaixo|menores} das operadoras tradicionais.

{Sem compromisso nenhum.|Sem te custar nada.} Posso {fazer uma simulação|mostrar uma comparação} para vocês verem se faz sentido {mudar|complementar} o que já usam.

{Posso te enviar os detalhes?|Faz sentido conversarmos?}`
    },
    {
      id:"vd-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

A {negocio} já está {satisfeita|satisfeito} com as taxas que paga hoje no cartão?

Pergunto porque {trabalho com soluções de pagamento|sou especialista em maquininhas e fintechs} e {muitos comerciantes|a maioria dos donos de negócio} que converso {estão pagando mais do que deveriam|não sabem que podem pagar menos}. {Não tem segredo:|É simples:} uma comparação rápida já mostra se tem margem para economizar.

{Faz sentido eu te mostrar os números?|Posso fazer uma simulação gratuita?} {Você não decide nada hoje.|Sem compromisso.}`
    }
  ],
  follow: [
    {
      id:"vd-f1", title:"Lembrete de oportunidade", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a rotina do dia a dia é corrida.|Sei que o movimento no negócio absorve o tempo.} {Só não queria que essa oportunidade passasse batida.|Queria só reforçar o contato.}

A proposta de {economia nas taxas|redução nas taxas do cartão} para a {negocio} continua {de pé|disponível}. {Posso fazer a simulação em menos de 10 minutos.|A comparação é rápida.}

{É só me dar um sinal.|É só me chamar.} {Te desejo muito sucesso de qualquer forma!|Boa sorte nos negócios!} 🙏🏼`
    },
    {
      id:"vd-f2", title:"Dado sobre pagamentos digitais", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te passar um dado rápido.

{Em 2024,|Atualmente,} {mais de 75%|quase 80%} das compras no varejo brasileiro são feitas {no cartão ou Pix|com meios eletrônicos}. Negócios que {otimizam suas taxas|reduzem o custo por transação} {ganham margem extra|liberam dinheiro} {todo mês|sem precisar vender mais}.

A {negocio} {pode estar deixando dinheiro na mesa|pode estar pagando mais do que deveria}. {Ainda posso fazer a simulação|Ainda tenho disponível a comparação} — {é gratuito e sem compromisso.|você não paga nada por isso.}

{Topa ver os números?|Posso te enviar a simulação?}`
    },
    {
      id:"vd-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Garanto que} essa é minha última mensagem.

{Só queria deixar registrado:|Só registrando:} {se um dia quiserem revisar as taxas do cartão|se a {negocio} quiser comparar o que paga hoje}, {estou disponível para a simulação.|podem me chamar que faço na hora.}

{As condições que tenho para oferecer|As taxas que consigo} {não são as mesmas para todo mundo.|são para quem eu atendo diretamente.}

{Quando for o momento, pode me chamar aqui mesmo.|É só me chamar quando fizer sentido.} {Boa sorte nos negócios!|Sucesso pra vocês!} 🙌`
    }
  ],
  reply: [
    {
      id:"vd-r1", title:"Solução completa · condições especiais", angle:"exclusividade",
      body:`Ótimo, {nome}! 🎉

{Tenho|Estou com} condições {especiais|exclusivas} para comerciantes da região. {Estou selecionando|Estou priorizando} alguns parceiros para {onboarding prioritário|ativação rápida} com {taxa reduzida|taxas diferenciadas}.

Aqui está o que ofereço para a {negocio}:

• Taxa de {1,49%|crédito à vista}: {a partir de|entre as menores do mercado}
• {Sem mensalidade|Zero de mensalidade} — você paga só quando vende
• Pix gratuito ilimitado
• Antecipação de recebíveis disponível
• Suporte dedicado pós-ativação

{Me diz o que achou|O que achou}? Posso te enviar a simulação com os valores reais para a {negocio}.`
    },
    {
      id:"vd-r2", title:"Resultado de cliente similar", angle:"prova social",
      body:`{nome}, deixa eu te contar o que aconteceu com {um comerciante aqui perto|um cliente da região}.

{Ele estava pagando|A empresa pagava} {em torno de 3,2% no crédito|taxas bem altas no cartão}. Após a migração para nossa solução, {a taxa caiu para 1,6%|a taxa foi cortada pela metade}. Com um faturamento de {R$ 20.000|R$ 30.000} no cartão por mês, {isso representou|essa diferença gerou} mais de R$ 300 de economia {todo mês|por mês} — sem mudar nada no negócio.

A {negocio} pode ter um resultado {parecido|similar}. {Quer que eu calcule para vocês?|Posso fazer a simulação com o faturamento de vocês?} 📊`
    },
    {
      id:"vd-r3", title:"Como a negocio sai ganhando", angle:"diferencial claro",
      body:`{nome}, vou {resumir|explicar} por que a {negocio} sai ganhando.

{Comparado às operadoras tradicionais:|Versus o que a maioria dos comerciantes paga hoje:}

✅ Taxa no crédito: {até 50%|significativamente} menor
✅ {Sem aluguel de maquininha|Equipamento sem custo de aluguel}
✅ Pix sem custo por transação
✅ {Receba em D+1 no débito|Recebimento rápido}
✅ {Controle pelo app|Gestão pelo celular}

{E sem contrato de fidelidade — se não gostar, é só cancelar.|Sem fidelidade: se não gostar, cancela sem multa.}

{Faz sentido a gente dar um próximo passo?|Posso agendar uma visita para te mostrar na prática?} 💳`
    },
    {
      id:"vd-r4", title:"Próximos passos · visita ou ativação", angle:"fechamento",
      body:`{nome}, o próximo passo é simples e {rápido|não toma muito tempo}.

{Posso ir pessoalmente até a {negocio}|Podemos resolver por aqui mesmo} para {mostrar a maquininha na prática|finalizar a ativação}. {Levo o equipamento já para testar.|É tudo resolvido no mesmo dia.}

Para ativar, só preciso de:
• CNPJ ou CPF do responsável
• Conta bancária para depósito
• {10 minutos do seu tempo|Uns minutinhos}

{Você tem disponibilidade essa semana?|Qual o melhor momento para a gente resolver?} {Pode ser hoje ainda se quiser.|Tem horário disponível agora?}`
    }
  ]
},

/* ================================================================
   ⚖️ ADVOGADO
   ================================================================ */
advogado: {
  first: [
    {
      id:"adv-p1", title:"Risco jurídico identificado", angle:"foco no problema",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e, como {advogado|profissional jurídico}, percebi uma questão que {vale a pena|pode ser importante} discutir com vocês.

{Muitas empresas do seu segmento|Negócios similares ao seu} operam com {exposição jurídica desnecessária|riscos jurídicos que poderiam ser evitados} — seja em contratos com clientes, relações trabalhistas ou questões regulatórias — {sem nem perceber.|sem ter recebido orientação adequada.}

{Posso oferecer|Gostaria de oferecer} uma conversa inicial {sem custo|gratuita} para {avaliar a situação|entender se há algo que precise de atenção} na {negocio}. {Sem compromisso nenhum.|Você decide depois se faz sentido.}

{Faz sentido conversarmos?|Posso te contatar para um diagnóstico rápido?}`
    },
    {
      id:"adv-p2", title:"Prevenção custa menos", angle:"valor do jurídico preventivo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Uma realidade que {poucos empresários conhecem|muita gente ignora}: o custo de {um processo trabalhista|uma ação judicial} {pode chegar a 5 a 10 vezes|costuma ser muito maior que} o custo de {uma assessoria jurídica preventiva.|ter um advogado cuidando do jurídico antes do problema aparecer.}

{Trabalho com|Atuo com} assessoria jurídica {preventiva e estratégica|para empresas e empreendedores}, ajudando {negócios como a {negocio}|pequenas e médias empresas} a {proteger o que construíram|reduzir riscos legais} {com custo acessível.|de forma que caiba no orçamento.}

{Posso apresentar como funciona|Posso te explicar} em uma conversa rápida, {sem custo|sem compromisso}. {Faz sentido?|Topa bater um papo?}`
    },
    {
      id:"adv-p3", title:"Consulta inicial gratuita", angle:"sem compromisso · geração de confiança",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Sou advogado|Sou {advogado|especialista jurídico}} e {ofereço|estou disponibilizando} uma {consulta inicial gratuita|conversa inicial sem custo} para {empreendedores da região|empresários locais}.

{A ideia|O objetivo} é simples: {entender a situação atual do seu negócio|conversar sobre o juridico da {negocio}} e identificar se há {pontos de atenção que valem revisar|riscos ou oportunidades jurídicas}. {Sem te vender nada.|Sem compromisso.}

{Se fizer sentido depois, conversamos sobre como posso ajudar.|Se quiser um acompanhamento depois, a gente decide juntos.}

{Faz sentido reservar 20 minutinhos?|Toparia uma conversa rápida?}`
    },
    {
      id:"adv-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

A {negocio} conta com assessoria jurídica atualmente?

Pergunto porque {sou advogado|atuo como advogado} com foco em {pequenas e médias empresas|negócios locais} e {muitos empreendedores|a maioria dos donos de negócio} que conheço {só buscam ajuda jurídica quando o problema já apareceu|esperam surgir um problema para procurar apoio} — quando {o custo é bem maior|já é mais caro resolver}.

{Posso bater um papo rápido, sem custo, para te mostrar como funciona?|Podemos conversar 15 minutinhos sem compromisso?} {Você não decide nada hoje.|Só para te apresentar.}`
    }
  ],
  follow: [
    {
      id:"adv-f1", title:"Lembrete + urgência", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só reforçando o contato}

{Sei que a agenda é corrida.|Sei que o dia a dia de empreendedor é puxado.} {Só não queria que a nossa conversa ficasse para depois de um problema aparecer.|Queria deixar a porta aberta.}

A {negocio} ainda pode contar com {a consulta inicial gratuita|aquela conversa inicial sem custo} que ofereci. {É rápida e pode evitar dores de cabeça futuras.|Não toma mais de 20 minutos.}

{É só me dar um sinal.|É só me chamar.} {Te desejo muito sucesso!|Boa sorte nos negócios!} ⚖️`
    },
    {
      id:"adv-f2", title:"Dado sobre processos no setor", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado que {chama atenção|é importante para empreendedores}.

{O Brasil registra mais de 80 milhões de processos ativos|O Brasil é um dos países com mais processos judiciais do mundo}. {Uma parte significativa envolve|Boa parte desses processos envolve} {relações trabalhistas e contratos|disputas entre empresas e clientes ou funcionários} que poderiam ser {prevenidos|evitados} com {orientação jurídica adequada|um contrato bem feito}.

{A {negocio} pode não ser a exceção.|Nenhuma empresa está imune.} {A consulta que ofereci|A conversa inicial} continua disponível, {sem custo|gratuita}.

{Faz sentido conversarmos?|Topa uma conversa rápida?}`
    },
    {
      id:"adv-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} {se a {negocio} precisar de|quando precisar de} apoio jurídico — {contrato, trabalhista, societário|seja lá qual for a área} — {pode me chamar aqui.|estou disponível.}

{A consulta inicial sempre é|Sempre ofereço} gratuita {e sem compromisso.|— você decide depois.}

{Sucesso pra vocês!|Boa sorte nos negócios!} ⚖️🙌`
    }
  ],
  reply: [
    {
      id:"adv-r1", title:"Apresentação do escritório e serviços", angle:"exclusividade",
      body:`Ótimo, {nome}! 🎉

{Fico feliz com o interesse.|Boa notícia!} Deixa eu te apresentar como {posso ajudar|trabalho} com a {negocio}.

Atuo com {assessoria jurídica preventiva e contenciosa|as principais áreas do jurídico empresarial}:

• Contratos (clientes, fornecedores, parceiros)
• Direito trabalhista e relações com colaboradores
• Questões societárias e abertura/regularização de empresa
• Cobranças e recuperação de crédito
• {Assessoria tributária básica|Orientação fiscal e tributária}

O diferencial: {acompanhamento próximo e linguagem acessível|você tem um advogado de confiança, sem juridiquês}. {Nada de resposta robotizada.|Comunicação direta pelo WhatsApp.}

{O que achou?|Me conta o que a {negocio} mais precisa agora e te explico como funciona.}`
    },
    {
      id:"adv-r2", title:"Caso de sucesso similar", angle:"prova social",
      body:`{nome}, deixa eu te contar {um caso|uma situação} {parecido com o da {negocio}|que aconteceu com um cliente meu}.

{Um cliente do meu escritório|Um empresário da região} {estava sem contratos formalizados com clientes|operava sem contrato com seus prestadores} e {levou uma ação trabalhista|recebeu uma notificação} que {poderia ter sido evitada|teria sido resolvida em minutos} com um simples documento.

{O custo do processo foi alto.|O desgaste e o valor foram significativos.} {Depois que formaliz amos tudo|Depois que ajustamos a estrutura}, {o negócio ficou bem mais protegido.|nenhum problema semelhante voltou a ocorrer.}

{A {negocio} pode {evitar esse caminho|estar bem protegida} com pouquíssimo esforço.|A prevenção custa muito menos.} {Posso te mostrar como?|Faz sentido conversarmos?}`
    },
    {
      id:"adv-r3", title:"Como trabalhamos · honorários", angle:"transparência",
      body:`{nome}, vou ser transparente sobre como funciona.

{Ofereço|Trabalho com} {planos de assessoria mensal|honorários acessíveis e previsíveis} para {pequenas e médias empresas|negócios como o seu}. {Não é uma conta que surpreende|Sem surpresa no valor} — você sabe exatamente o que paga e o que está coberto.

Para {começar|dar o primeiro passo}, {faço uma análise jurídica inicial|realizo um diagnóstico} {gratuita|sem custo} para entender o momento da {negocio} e te apresentar o que faria sentido {contratualmente|como próxima etapa}.

{Sem compromisso de continuidade.|Você decide depois.}

{Posso te mandar as opções de plano?|Quer que eu explique como funciona na prática?}`
    },
    {
      id:"adv-r4", title:"Próximos passos · consulta", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

{Podemos marcar uma conversa de 20 a 30 minutos|Posso te ligar ou a gente se fala por aqui} para eu entender {a situação atual da {negocio}|as necessidades jurídicas de vocês} e te apresentar {o que eu faria|como posso ajudar}.

{Pode ser online|Pode ser por videochamada, telefone ou pessoalmente} — {como preferir.|o que for mais cômodo para você.}

{Essa semana tem algum horário disponível?|Qual o melhor horário para você?} {Posso me adaptar à agenda de vocês.|Me diz o que funciona e a gente marca.}`
    }
  ]
},

/* ================================================================
   🎯 CONSULTOR EMPRESARIAL
   ================================================================ */
consultor: {
  first: [
    {
      id:"con-p1", title:"Diagnóstico gratuito", angle:"sem compromisso · alta resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e queria oferecer algo diferente: um {diagnóstico empresarial rápido|diagnóstico de negócios} {gratuito e sem compromisso.|sem custo e sem te comprometer a nada.}

{Trabalho|Sou consultor} com foco em {gestão e crescimento de pequenas e médias empresas|resultado prático para negócios locais}. Em {30 minutos|uma conversa rápida} consigo {identificar os principais gargalos|mapear os pontos que mais impactam o resultado} da {negocio}.

{Você não precisa virar cliente.|Sem compromisso nenhum.} {Se fizer sentido, a gente conversa mais. Se não fizer, fica o aprendizado.|Pode ser apenas uma troca de ideias.}

{Faz sentido?|Topa um papo rápido?}`
    },
    {
      id:"con-p2", title:"Problema que identifiquei", angle:"observação específica",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{Vi|Pesquisei} a {negocio} {no Google|pelo Maps} e {percebi|notei} {uma oportunidade que pode|algo que pode} {impactar bastante o resultado de vocês|valer muito para o negócio de vocês}.

{Não vou entrar em detalhes por mensagem — prefiro explicar direito.|Prefiro apresentar pessoalmente, mas vou dar um contexto.} {Trabalho|Atuo} como consultor com foco em {eficiência operacional e aumento de resultado|gestão e crescimento de negócios} — {e o perfil da {negocio} se encaixa exatamente no tipo de empresa que|e o que vi da {negocio} indica que} há {margem real para crescimento.|espaço para melhora de resultado.}

{Posso te apresentar o que identifiquei em 20 minutinhos?|Faz sentido a gente conversar rapidinho?} {Sem compromisso.|Você não decide nada hoje.}`
    },
    {
      id:"con-p3", title:"ROI de consultoria", angle:"foco no retorno",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

Consultoria costuma soar como {algo caro e teórico|gasto que não retorna}. Na prática, {o que faço|o que entrego} é {simples: identificar o que está travando o crescimento e resolver com ação.|diferente: foco em resultado real e mensurável.}

{Em média,|Na maioria dos casos,} {os negócios que trabalho|empresas que atendo} {identificam de 15% a 30% de oportunidade de melhora|encontram formas de crescer sem aumentar custos} nas primeiras semanas de diagnóstico.

{Posso oferecer um diagnóstico inicial gratuito|Gostaria de fazer uma análise inicial} para a {negocio}? {É sem custo e sem compromisso.|Você não assume nada.}

{Faz sentido conversarmos?|Topa uma conversa de 20 minutos?}`
    },
    {
      id:"con-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

A {negocio} está {atingindo os resultados que esperava|no ritmo que vocês gostariam}?

Pergunto porque {sou consultor|atuo como consultor empresarial} e {a maioria dos negócios que conheço|muitos empreendedores} tem {resultado aquém do potencial real|muito espaço para crescer} — {não por falta de esforço|não porque não trabalham}, mas por {processos que podem ser ajustados|oportunidades que passam despercebidas}.

{Posso oferecer uma conversa inicial sem custo?|Topa um diagnóstico rápido, gratuito?} {Você não decide nada hoje.|Sem compromisso.}`
    }
  ],
  follow: [
    {
      id:"con-f1", title:"Lembrete de diagnóstico", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a rotina de empreendedor absorve tudo.|Sei que o dia a dia é puxado.} {Só queria reforçar que|Só queria lembrar que} o {diagnóstico inicial gratuito|papo inicial} que ofereci ainda {está de pé|está disponível} para a {negocio}.

{Em 30 minutinhos|Em uma conversa rápida} já dá para {identificar onde estão os principais gargalos|ter uma visão de onde estão as principais oportunidades}. {É sem custo.|Sem te comprometer a nada.}

{É só me dar um sinal.|É só me chamar.} {Sucesso!|Boa sorte nos negócios!} 🎯`
    },
    {
      id:"con-f2", title:"Dado sobre gestão de negócios", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado rápido.

{Pesquisas do Sebrae mostram|Dados de mercado indicam} que {mais de 60% das pequenas empresas|a maioria dos pequenos negócios} que {fecham nos primeiros cinco anos|enfrentam dificuldades} têm {problemas de gestão como causa principal|falta de acompanhamento de indicadores e processos} — {não falta de clientes ou produto ruim.|não é o mercado.}

{A boa notícia|A diferença} é que {esses gargalos são identificáveis e solucionáveis.|identificar e corrigir esses pontos é possível e mais rápido do que parece.}

O {diagnóstico gratuito|papo que ofereci} para a {negocio} continua disponível. {Topa?|Faz sentido conversarmos?}`
    },
    {
      id:"con-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} se a {negocio} quiser {uma visão externa sobre o negócio|um diagnóstico de oportunidades de melhora}, {pode me chamar quando quiser.|estou disponível.}

{O diagnóstico inicial|A conversa inicial} sempre é {gratuita e sem compromisso.|sem custo — você decide depois.}

{Sucesso pra vocês!|Boa sorte nos negócios!} 🎯🙌`
    }
  ],
  reply: [
    {
      id:"con-r1", title:"Proposta de diagnóstico inicial", angle:"exclusividade",
      body:`Ótimo, {nome}! 🎉

Vou te explicar como funciona o {diagnóstico inicial|primeiro passo}.

É uma {conversa estruturada de 30 a 60 minutos|análise rápida e objetiva} onde {mapeio|levanto} os {principais indicadores e gargalos|pontos de atenção e oportunidades} da {negocio}. {Ao final,|No encerramento,} você recebe um {relatório simples e objetivo|resumo} com {o que está funcionando, o que pode melhorar e o que fazer primeiro.|prioridades claras.}

{Não tem custo.|É gratuito.} E você {decide depois|decide com calma} se quer {dar continuidade com uma proposta de consultoria.|um acompanhamento.}

{Me diz o que achou|O que achou}? Quando {você teria|teria} disponibilidade para a gente começar?`
    },
    {
      id:"con-r2", title:"Metodologia e entregáveis", angle:"transparência",
      body:`{nome}, deixa eu ser transparente sobre o que entrego.

{Trabalho com|Minha metodologia é} {análise de processos, gestão financeira e estratégia de crescimento|diagnóstico + plano de ação + acompanhamento}. Não é consultoria genérica — é {focado no que a {negocio} precisa agora.|adaptado à realidade do seu negócio.}

{O que você recebe:|Entregáveis concretos:}

• Diagnóstico dos principais gargalos
• Plano de ação com prioridades
• {Acompanhamento semanal ou quinzenal|Check-ins regulares} para garantir execução
• {Acesso direto por WhatsApp|Suporte contínuo}

{Os resultados costumam aparecer nas primeiras semanas.|A maioria dos clientes vê resultados em 30 a 60 dias.}

{Faz sentido pra vocês?|O que achou?}`
    },
    {
      id:"con-r3", title:"Resultado de cliente anterior", angle:"prova social",
      body:`{nome}, deixa eu te contar o que aconteceu {com um cliente da minha carteira|com um cliente que atendi recentemente}.

{Um negócio local|Uma empresa pequena} {estava com dificuldade de aumentar o faturamento|estava travada no mesmo nível de resultado} há {mais de 2 anos|bastante tempo}. Em {3 meses de acompanhamento|90 dias de consultoria}, {o resultado cresceu 28%|o faturamento subiu 30%} — {sem aumentar o quadro de funcionários|sem investir mais em publicidade}, apenas {ajustando processos internos e a estratégia comercial|reorganizando o que já existia}.

{A {negocio} tem o mesmo potencial.|Resultados parecidos são possíveis.} {Quer que a gente explore isso juntos?|Faz sentido a gente tentar?}`
    },
    {
      id:"con-r4", title:"Próximos passos", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

{Posso te mandar|Te envio} uma proposta {personalizada|objetiva} com {o escopo, a metodologia e o investimento|o que vou entregar e o valor} para a {negocio}.

{Ou, se preferir, marcamos|Ou marcamos} o diagnóstico inicial {primeiro — gratuito, sem compromisso, e já te dá clareza sobre o que faz sentido.|primeiro para você ter mais informação antes de decidir.}

{O que prefere?|Como prefere dar o próximo passo?} {Posso me adaptar ao que funcionar melhor para vocês.|Me diz o que funciona para a {negocio} e a gente combina.}`
    }
  ]
},

/* ================================================================
   🏠 CORRETOR DE IMÓVEIS
   ================================================================ */
corretor: {
  first: [
    {
      id:"cor-p1", title:"Avaliação gratuita do imóvel", angle:"valor imediato · sem compromisso",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} o {imóvel|negócio} de vocês {aqui no Google|pelo Maps} e queria te fazer uma proposta rápida: {uma avaliação gratuita|posso fazer uma avaliação de mercado gratuita} {do imóvel|da propriedade}, {sem custo e sem compromisso.|sem nenhuma obrigação.}

{Trabalho|Sou corretor} {nessa região há {algum tempo}|especializado nessa área} e {tenho uma boa leitura|conheço bem} do que o mercado está pagando {agora|hoje}. {Uma avaliação bem feita|Saber o valor real do imóvel} pode {fazer grande diferença|mudar bastante a estratégia} — {seja para vender, alugar ou apenas saber o patrimônio.|independente do objetivo.}

{Faz sentido eu te apresentar a avaliação?|Posso fazer isso para vocês?}`
    },
    {
      id:"cor-p2", title:"Tenho comprador qualificado", angle:"urgência real",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Estou trabalhando com|Atendo} {um cliente|compradores qualificados} que está {buscando um imóvel|à procura de propriedades} {nessa região|exatamente nessa área} e {o perfil da {negocio}|o seu imóvel} {pode se encaixar.|chamou minha atenção.}

{Sou corretor de imóveis|Trabalho com intermediação imobiliária} e {me especializo em conectar compradores e vendedores|facilito esse processo de forma rápida e segura} {nessa região.|na região.}

{Poderia|Teria interesse em} {conversar brevemente|trocar uma ideia} para verificar se faz sentido? {Não te comprometo a nada.|Sem compromisso nenhum.} {Só para entender se há sinergia.|É só uma conversa inicial.}`
    },
    {
      id:"cor-p3", title:"Oportunidade de mercado", angle:"educativo · valor",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{O mercado imobiliário em {bairro}|A região de {bairro}} está {em um bom momento|com boas oportunidades} {agora|atualmente}. {A valorização na região nos últimos meses|Os preços na área} {superou a média da cidade.|estão acima da média.}

{Sou corretor|Atuo como corretor de imóveis} especializado {nessa área|nessa região} e {posso te ajudar|gostaria de compartilhar} a entender {o que isso significa para a {negocio}|o impacto disso para o seu imóvel} — {seja para vender com melhor preço|seja pensando em venda,} {alugar com mais facilidade|locação} ou {tomar decisões mais informadas sobre o patrimônio.|apenas tomar melhores decisões.}

{Podemos trocar uma ideia rápida?|Faz sentido conversarmos?} {Sem custo e sem compromisso.|Só para te dar contexto.}`
    },
    {
      id:"cor-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Você tem|Vocês têm} algum interesse em {vender ou alugar|movimentar} o {imóvel|propriedade} {no momento|atualmente}, ou {está tudo certo|estão satisfeitos} com a situação atual?

Pergunto porque {sou corretor de imóveis|atuo com intermediação imobiliária} {na região|nessa área} e {às vezes aparece uma oportunidade boa|o mercado abre janelas} que vale {ao menos|pelo menos} conhecer. {Sem te comprometer a nada.|Sem pressão nenhuma.}

{É só me dar um sinal se quiser conversar.|Me conta se tiver interesse e a gente bate um papo.}`
    }
  ],
  follow: [
    {
      id:"cor-f1", title:"Lembrete de avaliação", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a rotina é corrida.|Sei que o dia a dia é corrido.} {Só queria lembrar que|Só reforçando que} {a avaliação gratuita|a conversa sobre o imóvel} que ofereci ainda {está de pé|está disponível}.

{O mercado da região está|As condições da região estão} {bem movimentadas|em boa fase} e {pode ser um ótimo momento para avaliar as opções.|pode valer ao menos saber o valor atual.}

{É só me dar um sinal.|É só me chamar.} {Sucesso!|Boa sorte!} 🏠`
    },
    {
      id:"cor-f2", title:"Dado sobre mercado imobiliário", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado {interessante|rápido}.

{Imóveis bem posicionados na {bairro}|Propriedades na região} têm {valorizado entre 8% e 15% ao ano|apresentado boa valorização} nos últimos tempos, {acima da inflação|acima da maioria dos investimentos tradicionais}. {Quem decide vender|Quem coloca o imóvel no mercado} no momento certo {consegue preço bem acima da média.|consegue condições muito melhores.}

{A avaliação gratuita que ofereci|Nossa conversa inicial} ainda {está disponível|está de pé} — {é sem custo e te dá uma visão real do momento.|pode te ajudar a entender o melhor momento para agir.}

{Topa conversarmos?|Faz sentido uma avaliação?}`
    },
    {
      id:"cor-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} {se em algum momento quiserem|quando quiserem} {avaliar, vender ou alugar|movimentar} o imóvel, {pode me chamar.|estou disponível.}

{Atendo a região|Sou especialista nessa área} e {tenho carteira de compradores e locatários ativos.|trabalho com uma boa base de clientes.}

{Sucesso pra vocês!|Boa sorte!} 🏠🙌`
    }
  ],
  reply: [
    {
      id:"cor-r1", title:"Portfólio · processo de venda ou locação", angle:"apresentação completa",
      body:`Ótimo, {nome}! 🏠

Deixa eu te explicar como trabalho.

{Atuo com|Especializo-me em} {venda e locação de imóveis|intermediação imobiliária} {na região há {algum tempo}|com foco nessa área} e {conheço bem|tenho boa leitura de} o perfil de compradores e locatários {que buscam imóveis aqui|interessados na região}.

{Meu processo:|Como funciona:}

• Avaliação real de mercado {sem custo|gratuita}
• {Divulgação nos principais portais e redes sociais|Exposição ampla do imóvel}
• {Filtragem e qualificação dos interessados|Só te apresento compradores sérios}
• {Acompanhamento jurídico da negociação|Suporte até a assinatura}
• {Comissão só no fechamento — sem custo antes disso.|Você não paga nada antes de vender.}

{O que achou?|Me conta mais sobre o imóvel e te apresento uma proposta.}`
    },
    {
      id:"cor-r2", title:"Resultado de cliente similar", angle:"prova social",
      body:`{nome}, deixa eu te contar {um caso recente|como foi com um cliente parecido}.

{Um proprietário|Uma família} {aqui na região|nessa área} estava {tentando vender o imóvel há meses sem resultado|com dificuldade de encontrar comprador} por conta própria. {Após|Com} {45 dias|dois meses} de parceria, {fechamos a venda|conseguimos o comprador} {acima do valor que eles esperavam|dentro do valor pedido} — sem {estresse de negociação|precisar negociar na base do desespero}.

{O diferencial foi|O que fez a diferença foi} {a qualificação dos compradores e a divulgação segmentada.|chegar ao comprador certo no momento certo.}

{A {negocio} pode ter um resultado parecido.|Posso apresentar uma estratégia similar para vocês.} {Faz sentido conversarmos?|Quando posso visitar o imóvel?}`
    },
    {
      id:"cor-r3", title:"Como funciona a parceria", angle:"transparência",
      body:`{nome}, vou ser transparente sobre como funciona.

{Trabalho com|A comissão padrão do mercado é} {entre 5% e 6% do valor da venda|a comissão de corretagem estabelecida pelo CRECI} — e {você só paga|esse valor só incide} {quando a venda for concretizada|após o fechamento do negócio}. {Antes disso, sem custo nenhum.|Não tem custo antecipado.}

{Para locação,|No caso de locação,} {a comissão equivale a um mês de aluguel|os custos são definidos na proposta} e {está incluso|inclui} {anúncio, visitas, análise de ficha e contrato.|todo o processo.}

{Você tem perguntas sobre algum detalhe?|Quer que eu te explique algum ponto específico?} {Prefiro deixar tudo claro antes de começar.|Transparência é fundamental na nossa relação.}`
    },
    {
      id:"cor-r4", title:"Próximos passos · visita ou avaliação", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

{Posso visitar o imóvel|Posso agendar uma visita} para {fazer a avaliação de mercado|entender o imóvel em detalhes} e {te apresentar a estratégia|te mostrar como proceeder}. {Leva menos de uma hora.|Não toma muito tempo.}

{Saindo da visita,|Após a avaliação,} você já tem {o valor real de mercado|um laudo de avaliação} e um {plano claro de ação.|roteiro do que fazer.}

{Você tem disponibilidade essa semana?|Qual o melhor horário para você?} {Posso me adaptar à agenda de vocês.|Me diz o que funciona melhor.}`
    }
  ]
},

/* ================================================================
   🛡️ AGENTE DE SEGUROS
   ================================================================ */
seguros: {
  first: [
    {
      id:"seg-p1", title:"Risco descoberto", angle:"foco na vulnerabilidade",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e, como {agente de seguros|especialista em proteção patrimonial}, {não consegui deixar de notar|queria compartilhar} que {negócios do seu segmento|empresas como a {negocio}} {têm riscos específicos|estão expostos a situações} que {muitas vezes ficam descobertos.|passam desapercebidos até um sinistro acontecer.}

{Incêndio, furto, responsabilidade civil, equipamentos|Eventos inesperados} {podem comprometer meses de trabalho|podem gerar prejuízo significativo} {sem um seguro adequado.|sem a proteção certa.}

{Posso te oferecer|Gostaria de fazer} uma {análise rápida e gratuita|simulação sem compromisso} para verificar {o que faz sentido proteger|os riscos que valem ser cobertos} na {negocio}. {Sem custo.|Sem te comprometer a nada.}

{Faz sentido?|Posso te ajudar com isso?}`
    },
    {
      id:"seg-p2", title:"Simulação gratuita sem compromisso", angle:"valor imediato",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Sou agente de seguros|Trabalho com seguros e proteção patrimonial} e {gostaria de te oferecer|queria te oferecer} uma {simulação gratuita|cotação gratuita} {e sem compromisso|e sem obrigação de contratar} para a {negocio}.

{Muitas vezes a gente descobre|O que acontece frequentemente é} que {o seguro ideal custa bem menos do que se imagina|o valor de proteção é menor do que o esperado} — {especialmente para negócios locais.|para pequenos e médios negócios.}

{Em 10 minutinhos|Em uma conversa rápida} consigo {te apresentar as melhores opções|montar uma proposta personalizada} {com o melhor custo-benefício.|sem te fazer pagar mais do que precisa.}

{Faz sentido?|Posso te enviar uma simulação?}`
    },
    {
      id:"seg-p3", title:"Você sabia que...", angle:"educativo · gatilho de curiosidade",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{Você sabia que|Uma informação importante:} {mais de 60% dos pequenos negócios|a maioria das empresas} que sofrem {um sinistro grave sem seguro|um incêndio, furto ou acidente} {não conseguem se recuperar completamente?|levam anos para se recuperar ou simplesmente fecham?}

{Não estou dizendo isso para assustar|Não é pra alarmar} — é só uma realidade que {os profissionais do setor|quem trabalha na área} {conhece bem.|vê acontecer.}

{Sou agente de seguros|Trabalho com proteção para negócios} e {posso fazer uma análise|gostaria de fazer uma simulação} {gratuita e rápida|sem custo e sem compromisso} dos riscos da {negocio}. {Você não precisa contratar nada.|Você vê e decide.}

{Faz sentido?|Topa uma análise rápida?}`
    },
    {
      id:"seg-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

A {negocio} já tem {seguro|alguma proteção} {para o negócio|para o patrimônio e operação}?

Pergunto porque {sou agente de seguros|trabalho com seguros para negócios} e {muitos empreendedores|boa parte dos donos de negócio} que conheço {estão descobertos sem saber|têm coberturas inadequadas ou muito caras}. {Uma revisão rápida|Uma simulação comparativa} pode {revelar bastante|surpreender positivamente}.

{Posso fazer uma simulação gratuita?|Faz sentido a gente conversar sobre isso?} {Sem compromisso.|Você vê os números e decide.}`
    }
  ],
  follow: [
    {
      id:"seg-f1", title:"Lembrete de proteção", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a rotina é corrida.|Sei que o dia a dia absorve.} {Só queria reforçar que|Queria deixar registrado que} {a simulação gratuita|a análise de cobertura} que ofereci ainda {está de pé|está disponível} para a {negocio}.

{Em 10 minutinhos a gente resolve.|É rápido e sem custo.} {Se não quiser contratar nada, fica ao menos com o diagnóstico.|Você não precisa assumir nada.}

{É só me dar um sinal.|É só me chamar.} {Boa sorte nos negócios!|Sucesso pra vocês!} 🛡️`
    },
    {
      id:"seg-f2", title:"Dado sobre sinistros", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado {rápido|importante}.

{Dados do setor de seguros no Brasil mostram|Pesquisas do setor indicam} que {mais de 70% das pequenas empresas|a maioria dos pequenos negócios} {não têm seguro adequado|estão subprotegidos ou sem seguro} — e {muitas só descobrem isso quando|o problema só fica evidente quando} {um evento inesperado acontece.|já é tarde.}

{A simulação gratuita|A análise de cobertura} que ofereci para a {negocio} ainda {está disponível|está de pé}. {É sem custo.|Não te compromete a nada.}

{Topa ver as opções?|Posso te enviar as simulações?}`
    },
    {
      id:"seg-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} {se um dia quiserem revisar a proteção|quando quiserem avaliar ou contratar um seguro} para a {negocio}, {pode me chamar.|estou disponível.}

{Costumo conseguir condições diferenciadas|As condições que tenho acesso} {para quem eu atendo diretamente.|não são as mesmas de qualquer corretora.}

{Sucesso pra vocês!|Boa sorte nos negócios!} 🛡️🙌`
    }
  ],
  reply: [
    {
      id:"seg-r1", title:"Plano ideal · condições exclusivas", angle:"exclusividade",
      body:`Ótimo, {nome}! 🛡️

{Vou apresentar|Deixa eu te mostrar} as melhores opções para a {negocio}.

{Trabalho com as principais seguradoras do mercado|Tenho acesso a condições de diversas seguradoras} e {consigo montar|posso estruturar} {uma cobertura sob medida|um plano personalizado} {com o melhor custo-benefício.|que faz sentido para o tamanho e o perfil da {negocio}.}

{Para negócios como o seu, as coberturas mais comuns são:|As proteções que mais fazem sentido:}

• Incêndio e danos ao patrimônio
• Responsabilidade civil (clientes e terceiros)
• {Roubo, furto e vandalismo|Segurança patrimonial}
• {Equipamentos e maquinário|Proteção operacional}
• {Lucros cessantes|Proteção de receita em caso de sinistro}

{Me conta um pouco mais sobre a {negocio}|Pode me dar mais detalhes?} — {assim consigo montar uma simulação certeira.|para eu preparar uma proposta mais precisa.}`
    },
    {
      id:"seg-r2", title:"Comparativo · economia possível", angle:"diferencial claro",
      body:`{nome}, vou te dar um panorama {honesto|claro}.

{Comparando o mercado atual,|No cenário atual de seguros,} {negócios sem seguro adequado|empresas que operam sem proteção} {correm riscos que podem representar|ficam expostas a prejuízos de} {meses ou anos de trabalho|valores que superam em muito o prêmio anual}.

{Ao mesmo tempo,|Por outro lado,} {seguros superdimensionados|coberturas excessivas} {cobram mais do que o necessário.|têm custo desnecessário.}

O que faço é {encontrar o equilíbrio|encontrar a proteção certa} — {cobertura suficiente pelo menor custo possível|o que protege de verdade sem exagero}. {A diferença de preço pode surpreender.|Muitos clientes economizam de 20% a 40% vs o seguro anterior.}

{Quer que eu monte a simulação comparativa?|Posso preparar uma proposta para você comparar?}`
    },
    {
      id:"seg-r3", title:"Caso de cliente atendido", angle:"prova social",
      body:`{nome}, deixa eu te contar {um caso|uma situação real} {que aconteceu com um cliente meu|que vivenciei com um cliente da região}.

{Um pequeno comércio|Um negócio parecido com o de vocês} {sofreu um furto|teve um problema} que {gerou um prejuízo de mais de R$ 15.000|causou um impacto financeiro significativo}. {Como tinha seguro adequado,|Com a proteção certa,} {recebeu a indenização|foi indenizado} em {menos de 30 dias|poucos dias} e {conseguiu se recuperar sem impacto no caixa.|não sentiu no fluxo de caixa.}

{Sem o seguro,|Sem proteção,} {teria sido uma situação muito difícil.|o impacto teria sido muito maior.}

{A {negocio} merece essa tranquilidade.|Posso preparar uma cobertura parecida para vocês.} {Faz sentido?|Posso montar a proposta?}`
    },
    {
      id:"seg-r4", title:"Próximos passos", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

Para {montar a proposta ideal|preparar a simulação} para a {negocio}, só preciso de {algumas informações básicas|alguns dados rápidos}:

• Tipo de atividade e tamanho do espaço ({m² aproximado|metragem})
• {Valor estimado do equipamento|Patrimônio que deseja proteger}
• {Se já tem algum seguro|Coberturas que já possui, se houver}

{Com isso|Com essas informações} {preparo a simulação em até 24 horas|te envio as opções em pouco tempo} — {comparativo entre seguradoras e a recomendação mais adequada.|você compara e decide.}

{Pode me mandar esses dados?|Topa me passar essas informações?}`
    }
  ]
},

/* ================================================================
   🤝 REPRESENTANTE COMERCIAL
   ================================================================ */
representante: {
  first: [
    {
      id:"rep-p1", title:"Margem atrativa disponível", angle:"proposta de valor direta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e queria fazer uma proposta {direta|rápida}.

{Represento|Trabalho como representante de} {uma empresa com produtos|marcas} {que têm boa saída no mercado local|com alta demanda na região} e {estou buscando|estou selecionando} {parceiros distribuidores|revendedores} {nessa área|na região de {cidade}}.

{As condições são|Trabalho com} {margem de revenda acima da média|condições diferenciadas para quem se interessa}: {compra mínima acessível|pedido mínimo baixo} e {suporte de vendas incluído|material de apoio junto}.

{Posso te enviar o portfólio?|Faz sentido eu te apresentar o que tenho?} {Sem compromisso.|Você vê e decide.}`
    },
    {
      id:"rep-p2", title:"Exclusividade de região disponível", angle:"urgência · oportunidade",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Tenho uma oportunidade|Estou com uma proposta} {que vale ao menos ouvir|que pode interessar à {negocio}}.

{Represento|Sou representante de} {uma empresa que está expandindo|marcas em expansão na região} e {ainda há exclusividade de representação disponível|ainda não tenho parceiro definido} para {essa área|a região de {bairro} e {cidade}}.

{Exclusividade|Território exclusivo} significa {que só você vende os produtos da marca|que o revendedor da região fica com a preferência} — {e o cliente que está aqui é só seu.|e sem concorrência interna.}

{Faz sentido conhecer melhor?|Posso te apresentar a proposta?} {Sem custo, sem compromisso.|Você vê e decide.}`
    },
    {
      id:"rep-p3", title:"Abertura de parceria", angle:"relacionamento",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e {acredito que|vejo que} {pode haver|há} {uma boa sinergia|uma oportunidade interessante} entre {o que represento|o portfólio que tenho} e {o perfil dos clientes de vocês|o que a {negocio} atende}.

{Represento|Trabalho com} {produtos/serviços com boa demanda|linhas com bom giro} na {região|área} e {estou construindo uma rede de parceiros distribuidores|busco parceiros sérios para distribuição}.

{Não precisa decidir nada agora.|Sem compromisso.} {Posso te apresentar o portfólio|Gostaria apenas de te mostrar o que tenho} para você avaliar se faz sentido. {Faz sentido?|Topa conhecer?}`
    },
    {
      id:"rep-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

A {negocio} {costuma|tem interesse em} {trabalhar com revendas|conhecer novos fornecedores e parceiros comerciais}?

Pergunto porque {sou representante comercial|atuo como representante} e {estou buscando parceiros na região|tenho um portfólio que pode complementar o que vocês já oferecem}. {Às vezes aparece|Pode aparecer} uma {linha de produto|oportunidade} que {encaixa muito bem|faz sentido} no perfil de clientes de vocês.

{Faz sentido eu te enviar o catálogo?|Posso te apresentar o que tenho?} {Você vê com calma e decide.|Sem compromisso.}`
    }
  ],
  follow: [
    {
      id:"rep-f1", title:"Lembrete de oportunidade", angle:"o mais versátil",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a correria do dia a dia é grande.|Sei que o dia a dia é corrido.} {Só queria reforçar que|Queria deixar registrado que} a oportunidade de {parceria|representação} que apresentei {ainda está disponível|ainda está de pé} para a {negocio}.

{As condições que tenho|O portfólio que represento} {têm boa saída na região.|tem se encaixado bem no perfil de clientes aqui.}

{É só me dar um sinal.|É só me chamar.} {Sucesso nos negócios!|Boa sorte!} 🤝`
    },
    {
      id:"rep-f2", title:"Dado sobre o mercado", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado {rápido|interessante}.

{Revendedores que diversificam|Negócios que trabalham com novas linhas} {o portfólio com categorias complementares|produtos complementares ao principal} {costumam aumentar o ticket médio em 20% a 40%|registram aumento significativo no faturamento} — {sem precisar buscar novos clientes.|com a base de clientes que já têm.}

{O portfólio que represento|O que tenho para oferecer} pode ser exatamente isso para a {negocio}. {A proposta continua disponível.|Posso te enviar o catálogo atualizado.}

{Faz sentido conversarmos?|Topa ver o que tenho?}`
    },
    {
      id:"rep-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} {se a {negocio} quiser|quando quiserem} conhecer {o portfólio|as condições de parceria}, {pode me chamar.|estou disponível.}

{As condições de exclusividade de região|A proposta de parceria} {podem mudar dependendo de quem fechar primeiro.|são para quem topa primeiro.}

{Sucesso pra vocês!|Boa sorte nos negócios!} 🤝🙌`
    }
  ],
  reply: [
    {
      id:"rep-r1", title:"Portfólio · condições especiais", angle:"apresentação completa",
      body:`Ótimo, {nome}! 🤝

Deixa eu te apresentar {o que tenho|o portfólio e as condições} para a {negocio}.

{Represento|Trabalho com} {[produto/serviço que representa]} com {forte demanda na região|bom giro no mercado local}. {As condições|Como funciona:}:

• {Pedido mínimo acessível|Entrada a partir de} {[valor mínimo]}
• {Margem de revenda de|Comissão/margem} {[percentual de margem]}%
• {Prazo de pagamento|Condições de pagamento}: {[condição]}
• {Suporte de vendas e material|Apoio para revenda} incluído
• {Entrega|Logística} para {a região toda|toda a área de vocês}

{Tenho condições especiais|Posso oferecer condições diferenciadas} para {primeiros pedidos|quem fecha agora}. {Me diz o que achou.|Quer que eu te envie o catálogo completo?}`
    },
    {
      id:"rep-r2", title:"Como funciona a parceria", angle:"transparência",
      body:`{nome}, vou ser transparente sobre como funciona.

{Não cobro|Sem custo de entrada} — a parceria {começa com|é ativada por} um {pedido mínimo|primeiro pedido} {acessível|sem grande comprometimento de capital}. {Você testa|A {negocio} experimenta} com {um lote pequeno|uma quantidade inicial} e {vê na prática se tem saída.|decide se faz sentido expandir.}

{Se funcionar, aumentamos o volume.|A partir daí, a relação vai crescendo conforme a demanda.} {Se não funcionar, sem compromisso de continuidade.|Se não se encaixar, sem obrigação de continuar.}

{Já atendo|Tenho parceiros} {outros negócios na região|revendedores na área} com bons resultados — posso {te colocar em contato|te mostrar referências} se quiser ouvir a experiência deles.

{Faz sentido tentarmos?|Quer dar o primeiro passo?}`
    },
    {
      id:"rep-r3", title:"Resultado de parceiro similar", angle:"prova social",
      body:`{nome}, deixa eu te contar {o que aconteceu|um resultado} com {um parceiro na região|um revendedor que trabalha comigo aqui}.

{Começou com um pedido pequeno, só para testar.|Começamos com um volume reduzido.} {Em três meses,|Nos primeiros 90 dias,} {o produto virou uma das linhas mais vendidas do negócio|o produto se encaixou no perfil de clientes deles} e {o volume de pedidos triplicou.|o faturamento cresceu com essa linha.}

{O diferencial foi|O que fez a diferença foi} {que o produto complementava o que já vendiam.|a sinergia com o que já ofereciam.}

{A {negocio} pode ter um resultado parecido.|Vejo o mesmo potencial aqui.} {Topa tentarmos?|Quer dar o primeiro passo?}`
    },
    {
      id:"rep-r4", title:"Próximos passos · pedido inicial", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

{Posso te enviar|Mando agora} {o catálogo completo e a tabela de preços|a tabela com os produtos, condições e prazos} para a {negocio} avaliar com calma.

{Se quiser,|Se preferir,} também posso {visitar pessoalmente|ir até vocês} para {apresentar as amostras|mostrar os produtos na prática} — {fica mais fácil de avaliar.|assim você vê, toca e decide.}

{Qual prefere?|Como prefere conhecer melhor?} {Te mando o catálogo agora|Posso ir essa semana} {— é só me dizer.|— me diz o que é mais cômodo.}`
    }
  ]
},

/* ================================================================
   📊 CONTADOR
   ================================================================ */
contador: {
  first: [
    {
      id:"cnt-p1", title:"Risco fiscal identificado", angle:"foco no problema",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

{Vi|Encontrei} a {negocio} {aqui no Google|pelo Maps} e, como {contador|especialista em contabilidade}, {queria compartilhar|não pude deixar de notar} que {empresas do seu segmento|negócios como o seu} {frequentemente|muitas vezes} têm {oportunidades de economia tributária não aproveitadas|situações que geram risco fiscal} sem {perceber|receber orientação adequada}.

{Enquadramento tributário errado, obrigações acessórias não entregues, nota fiscal mal emitida|Erros pequenos no fiscal e contábil} podem {gerar multas e juros significativos|custar caro} sem {nenhum aviso prévio.|que o dono sequer saiba.}

{Posso oferecer|Gostaria de oferecer} uma {análise rápida e gratuita|consulta inicial sem custo} da situação tributária da {negocio}. {Sem compromisso.|Você vê e decide.}

{Faz sentido?|Posso te ajudar?}`
    },
    {
      id:"cnt-p2", title:"Economia de imposto possível", angle:"retorno financeiro",
      body:`{Oi|Olá}, {nome}. {Rapidinho|Só um segundo}

{Sou contador|Trabalho com contabilidade} e queria compartilhar algo {que impacta|que pode impactar bastante} o resultado da {negocio}.

{A escolha do regime tributário ideal|O enquadramento correto} — Simples Nacional, Lucro Presumido ou Lucro Real — {pode representar uma economia de|pode reduzir a carga tributária em} {10% a 30%|valores significativos} {nos impostos que a empresa paga.|dependendo do perfil do negócio.}

{Muitos empresários|A maioria dos donos de negócio que conheço} {não revisam isso com frequência|ficam anos no regime errado} e {pagam mais do que deveriam.|a diferença vai direto pro caixa do governo.}

{Posso fazer uma análise gratuita|Gostaria de verificar} {para a {negocio}|isso para vocês}? {Sem compromisso.|Você vê o resultado e decide.}`
    },
    {
      id:"cnt-p3", title:"Revisão contábil gratuita", angle:"sem compromisso · valor imediato",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

{Sou contador|Atuo com contabilidade e assessoria fiscal} e {estou oferecendo|gostaria de oferecer} {uma revisão contábil gratuita|uma análise fiscal sem custo} para {negócios da região.|empresas locais.}

{A ideia é simples:|O que faço:} verifico {se a {negocio} está no regime tributário ideal|se há oportunidades de economia de imposto}, se {há obrigações em aberto|as obrigações acessórias estão em dia} e se {o contador atual está entregando o que poderia|o suporte que vocês têm está adequado ao porte do negócio}.

{Sem te comprometer a trocar de contador.|Você não precisa mudar nada depois.} {É só para ter clareza.|É só para você ter uma segunda opinião.}

{Faz sentido?|Topa a revisão gratuita?}`
    },
    {
      id:"cnt-p4", title:"A mais leve", angle:"abre-porta · maior resposta",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai?}

A {negocio} {está satisfeita|vocês estão satisfeitos} com {o suporte contábil que têm|a contabilidade atual}?

Pergunto porque {sou contador|atuo com contabilidade} e {muitos empreendedores|a maioria dos donos de negócio} que conheço {estão pagando mais imposto do que deveriam|têm contabilidade que funciona só no básico} — {sem saber que poderiam economizar|sem ter acesso a planejamento tributário de verdade}.

{Posso fazer uma análise gratuita?|Faz sentido a gente conversar rapidinho?} {Você não decide nada hoje.|Sem compromisso.}`
    }
  ],
  follow: [
    {
      id:"cnt-f1", title:"Lembrete de prazo fiscal", angle:"urgência real",
      body:`{Oi|Olá}, {nome}. {Passando rapidinho aqui|Só um oi}

{Sei que a rotina de empreendedor é puxada.|Sei que o dia a dia absorve tudo.} {Só queria reforçar que|Queria lembrar que} {a análise gratuita|a revisão fiscal} que ofereci ainda {está de pé|está disponível} para a {negocio}.

{Com o calendário fiscal sempre em movimento,|Com os prazos de obrigações acessórias,} {pode ser um bom momento para revisar a situação.|pode fazer sentido dar uma olhada agora.}

{É só me dar um sinal.|É só me chamar.} {Sucesso nos negócios!|Boa sorte!} 📊`
    },
    {
      id:"cnt-f2", title:"Dado sobre custo de irregularidade", angle:"educativo",
      body:`{Oi|Olá}, {nome}. {Tudo bem?|Como vai você?}

Deixa eu te mandar um dado {rápido|importante}.

{A Receita Federal|O Fisco} multa {atrasos e irregularidades|empresas com atrasos ou erros} com {encargos que podem chegar a 20% do valor devido|juros e multas que acumulam rapidamente}. {Além disso,|E além das multas,} {empresa em situação irregular|negócio com pendências fiscais} {fica impedida de emitir certidões|não consegue participar de licitações ou acessar crédito}.

{A {negocio} pode estar exposta a isso sem saber.|Muitos negócios têm pendências que não sabem.}

{A análise gratuita que ofereci|O diagnóstico fiscal} continua {disponível|de pé}. {Não te compromete a nada.|É sem custo.}

{Topa?|Faz sentido verificarmos?}`
    },
    {
      id:"cnt-f3", title:"Última tentativa", angle:"escassez sutil",
      body:`{Oi|Olá}, {nome}. {Prometo que|Essa é} minha última mensagem.

{Só queria deixar registrado:|Registrando:} {se um dia quiserem revisar a contabilidade|quando precisarem de apoio fiscal ou contábil} da {negocio}, {pode me chamar.|estou disponível.}

{A análise inicial|O diagnóstico} sempre é {gratuito e sem compromisso.|sem custo — você decide depois.}

{Sucesso pra vocês!|Boa sorte nos negócios!} 📊🙌`
    }
  ],
  reply: [
    {
      id:"cnt-r1", title:"Apresentação dos serviços", angle:"completo · transparente",
      body:`Ótimo, {nome}! 📊

{Deixa eu te apresentar|Vou te contar} como {posso ajudar|trabalho} com a {negocio}.

{Ofereço|Trabalho com} {contabilidade completa e assessoria tributária|os principais serviços contábeis}:

• Escrituração contábil e fiscal
• Folha de pagamento e {eSocial|encargos trabalhistas}
• {Obrigações acessórias|Declarações e certidões} (SPED, DAS, DCTF, etc.)
• Planejamento tributário — {qual regime paga menos imposto|enquadramento ideal}
• {Abertura, alteração e encerramento|Regularização} de empresa
• {Relatórios gerenciais|Balanço e DRE} para tomada de decisão

{Tudo com atendimento próximo|Com comunicação direta} — {você fala comigo diretamente, não com um atendente.|sem fila e sem telefone que não atende.}

{O que achou?|Me conta o que a {negocio} mais precisa e te faço uma proposta.}`
    },
    {
      id:"cnt-r2", title:"Diferencial · como me comparo", angle:"posicionamento",
      body:`{nome}, vou ser {honesto|transparente} sobre o que ofereço de diferente.

{Muitas contabilidades|Escritórios contábeis tradicionais} {funcionam no automático|entregam o mínimo obrigatório} — emitem a nota, recolhem o imposto, entregam as obrigações. {Ponto final.|E nada mais.}

{O que faço além disso:|O meu diferencial:}

✅ {Análise periódica|Revisão frequente} do regime tributário — {se sua empresa cresceu|se o perfil mudou}, pode ser hora de mudar
✅ {Comunicação proativa|Aviso antecipado} sobre prazos e mudanças fiscais
✅ {Relatórios simples|Resumos mensais em linguagem acessível} — não precisar ser contador para entender
✅ {Atendimento por WhatsApp|Contato direto} para dúvidas rápidas — sem protocolo

{Vale a pena comparar?|Quer que eu te envie uma proposta?}`
    },
    {
      id:"cnt-r3", title:"Resultado de cliente anterior", angle:"prova social",
      body:`{nome}, deixa eu te contar {um caso|uma situação real} {de um cliente que atendo|que aconteceu recentemente}.

{Uma empresa|Um negócio} {do mesmo segmento|parecida com a {negocio}} estava {no regime tributário errado há anos|pagando muito mais imposto do que deveria}. Após {uma análise tributária|a revisão que fizemos}, {migramos o enquadramento|fizemos a mudança de regime} e {a economia foi de R$ 1.200 por mês.|o negócio começou a pagar menos em imposto todo mês.}

{Em 12 meses, foram mais de R$ 14.000 economizados.|A diferença foi significativa ao longo do ano.} {Dinheiro que ficou no caixa da empresa.|Valor que antes ia para o governo e agora fica no negócio.}

{A {negocio} pode ter um resultado parecido.|Vale a pena verificar.} {Posso fazer a análise?|Quer que eu verifique?}`
    },
    {
      id:"cnt-r4", title:"Próximos passos", angle:"fechamento",
      body:`{nome}, o próximo passo é simples.

{Posso fazer|Para iniciar,} {uma análise tributária inicial|o diagnóstico inicial} — {gratuita|sem custo} — para a {negocio}. Para isso, só preciso de {algumas informações básicas|dados simples}:

• CNPJ e regime tributário atual
• {Faturamento mensal aproximado|Volume médio mensal}
• {Atividade principal|Ramo de atuação}

{Com isso|Com esses dados,} {preparo a análise em até 48 horas|faço o diagnóstico em pouco tempo} e te apresento {o resultado e uma proposta de honorários.|o que encontrei e o que sugiro.}

{Pode me mandar esses dados?|Topa compartilhar essas informações?}`
    }
  ]
}

}; // fim profileMessages
