import { useMemo, useState } from 'react'
import { CABLE_BOX_M } from '../data/defaults'

export function ToolsView({ onBack }: { onBack: () => void }) {
  const [cable, setCable] = useState('1200')
  const [cameras, setCameras] = useState('8')
  const [days, setDays] = useState('15')
  const [bitrate, setBitrate] = useState('4')
  const [poeLoad, setPoeLoad] = useState('120')
  const [poeBudget, setPoeBudget] = useState('150')
  const [area, setArea] = useState('240')
  const [people, setPeople] = useState('30')

  const boxes = useMemo(() => {
    const meters = Number(cable.replace(',', '.')) || 0
    return Math.ceil((meters * 1.1) / CABLE_BOX_M)
  }, [cable])

  const storageTb = useMemo(() => {
    const cam = Number(cameras) || 0
    const d = Number(days) || 0
    const mbps = Number(bitrate.replace(',', '.')) || 0
    const bits = cam * mbps * 1_000_000 * d * 86400
    return bits / 8 / 1e12
  }, [cameras, days, bitrate])

  const aps = useMemo(() => {
    const byArea = Math.ceil((Number(area) || 0) / 120)
    const byPeople = Math.ceil((Number(people) || 0) / 25)
    return Math.max(1, byArea, byPeople)
  }, [area, people])

  const poeOk = (Number(poeLoad) || 0) <= (Number(poeBudget) || 0)

  return (
    <main className="tools-page">
      <button type="button" className="ghost" onClick={onBack}>
        Voltar
      </button>
      <h1>Contas rápidas de obra</h1>
      <p>Estimativas para compra e pré-dimensionamento. O projeto na planta continua sendo a base do orçamento.</p>
      <div className="tool-grid">
        <article>
          <h2>Caixas de cabo</h2>
          <label>
            Metros já com a sua conta
            <input value={cable} onChange={(event) => setCable(event.target.value)} />
          </label>
          <p data-testid="calc-boxes">
            {boxes} caixa(s) de 305 m, com 10% de folga.
          </p>
        </article>
        <article>
          <h2>HD para CFTV</h2>
          <label>
            Câmeras
            <input value={cameras} onChange={(event) => setCameras(event.target.value)} />
          </label>
          <label>
            Dias
            <input value={days} onChange={(event) => setDays(event.target.value)} />
          </label>
          <label>
            Mbps por câmera
            <input value={bitrate} onChange={(event) => setBitrate(event.target.value)} />
          </label>
          <p data-testid="calc-hd">{storageTb.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} TB</p>
        </article>
        <article>
          <h2>PoE do switch</h2>
          <label>
            Carga (W)
            <input value={poeLoad} onChange={(event) => setPoeLoad(event.target.value)} />
          </label>
          <label>
            Orçamento PoE (W)
            <input value={poeBudget} onChange={(event) => setPoeBudget(event.target.value)} />
          </label>
          <p data-testid="calc-poe">{poeOk ? 'A carga cabe no orçamento informado.' : 'A carga passa do orçamento. Troque o switch ou divida os equipamentos.'}</p>
        </article>
        <article>
          <h2>Quantos APs</h2>
          <label>
            Área (m²)
            <input value={area} onChange={(event) => setArea(event.target.value)} />
          </label>
          <label>
            Pessoas
            <input value={people} onChange={(event) => setPeople(event.target.value)} />
          </label>
          <p data-testid="calc-aps">{aps} access point(s), pelo critério mais exigente entre área e pessoas.</p>
        </article>
      </div>
    </main>
  )
}
