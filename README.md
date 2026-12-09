# fundacao_bom_sucesso_proj_FV_20226

Dashboards criados para o Projeto FV da Fundação Bom Sucesso em 2026.

Site estático com dois dashboards do estudo de viabilidade V03 da instalação fotovoltaica de 130,2 kWp na sede da Fundação (Restelo, Lisboa):

| Página | Conteúdo |
|---|---|
| [`public/index.html`](public/index.html) | Página inicial com ligação aos dois dashboards |
| [`public/excel/`](public/excel/) | Modelo Excel a 25 anos: resumo, premissas, cenários, tarifas, verificação da proposta, opção de compra, análise do contrato e diligência |
| [`public/relatorio/`](public/relatorio/) | Relatório de viabilidade V03, capítulo a capítulo, com tabelas, gráficos, mind map e anexos A–G |

## Estrutura

```
public/
  index.html          página inicial
  comum/              estilos, utilitários de gráficos (d3) e tema claro/escuro
  excel/              dashboard do modelo Excel + data/*.json
  relatorio/          dashboard do relatório + data/*.json + imagens do mind map
vercel.json           publicação no Vercel (pasta public)
```

Os dados estão em ficheiros JSON em `data/`, ao lado de cada página. O `comum/dash.js` lê esses ficheiros e desenha os gráficos e as tabelas; o d3 v7 é carregado de um CDN.

## Ver localmente

```
cd public
python -m http.server 8000
```

e abrir http://localhost:8000.

## Nota

Análise de referência; não substitui proposta vinculativa, projeto elétrico ou parecer jurídico. Os documentos de origem (proposta, contrato, relatório Word/PDF e folha de cálculo) não fazem parte deste repositório.
