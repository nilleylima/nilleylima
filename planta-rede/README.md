# PlantaRede

Ferramenta de pré-projeto para instaladores e integradores: planta baixa, pontos de rede, CFTV, Wi-Fi, rack, materiais, orçamento em reais e proposta para o cliente.

## Como rodar

```bash
cd planta-rede
npm install
npm run dev
```

Abra o endereço local e use **Abrir exemplo da clínica**.

## O que o app faz

- Envia planta em PDF, PNG ou JPG
- Marca a escala com uma medida conhecida
- Posiciona rack, dados, AP, câmera, TV e telefone
- Desenha paredes, eletrocalha, eletroduto e área de cobertura
- Lança cada cabo até o rack, no automático ou pelo caminho manual, e soma a metragem
- Avisa lance acima de 90 m e calcula caixas de 305 m
- Simula mapa de calor Wi-Fi com atenuação de parede
- Monta rack, topologia e mapa de portas
- Gera materiais, orçamento com acréscimo e impostos, e link de proposta
- Inclui contas rápidas de caixas, HD, PoE e quantidade de APs

Os projetos ficam salvos no navegador. O resultado é um pré-projeto: confirme rotas e quantidades em vistoria antes da execução.

## Testes

```bash
npm test
npm run build
```
