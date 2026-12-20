import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export interface PlanImage {
  dataUrl: string
  width: number
  height: number
  pageCount: number
}

function fit(width: number, height: number, max = 1400): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export async function readPlanFile(file: File, pageNumber = 1): Promise<PlanImage> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const data = await file.arrayBuffer()
    const pdf = await pdfjs.getDocument({ data }).promise
    const page = await pdf.getPage(Math.min(Math.max(pageNumber, 1), pdf.numPages))
    const base = page.getViewport({ scale: 1 })
    const size = fit(base.width, base.height)
    const viewport = page.getViewport({ scale: size.width / base.width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas indisponível')
    await page.render({ canvas, canvasContext: context, viewport }).promise
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.86),
      width: canvas.width,
      height: canvas.height,
      pageCount: pdf.numPages,
    }
  }

  const bitmap = await createImageBitmap(file)
  const size = fit(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponível')
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
    width: size.width,
    height: size.height,
    pageCount: 1,
  }
}
