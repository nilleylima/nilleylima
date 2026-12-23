# Rack Telecom · prévia

Prévia para validar um designer de rack de telecom no navegador. Não substitui o PlantaRede.

## Como rodar

```bash
cd rack-telecom
npm install
npm run dev
```

Abra o endereço local. O exemplo já vem com rack 42U, equipamentos, etiquetas e cabos.

## O que dá para validar

- Vistas Iso, Frontal, Traseira, Lateral, Superior e Sala
- Etiquetas com nome, equipamento, ou os dois
- Catálogo e instalação no próximo U livre
- Subir, descer, renomear e remover equipamento
- Ligação porta a porta, pela vista 3D ou pela lista de portas, e lista de cabos
- Exportação CSV

O desenho fica salvo neste navegador. Use **Restaurar exemplo** para voltar ao rack inicial.

## Testes

```bash
npm test
npm run build
```
