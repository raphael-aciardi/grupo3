import { ImagePlus, X } from 'lucide-react'
import { useEffect, useMemo, type ComponentProps } from 'react'
import { FOTO_TIPOS_ACEITOS } from '@/domain'
import { Button } from '@/presentation/components/ui/button'
import { cn } from '@/presentation/lib/utils'

interface AreaFotoProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type'> {
  arquivo?: File
  onArquivoChange: (arquivo: File | undefined) => void
  /** Foto já salva (edição) ou do produto escolhido, mostrada como referência. */
  fotoAtualUrl?: string
  descricaoFotoAtual?: string
}

/**
 * Área tracejada "Selecionar imagem" do protótipo. O input de arquivo fica visualmente
 * oculto mas focável; a área inteira é o <label> dele e mostra o foco do teclado.
 */
export function AreaFoto({
  arquivo,
  onArquivoChange,
  fotoAtualUrl,
  descricaoFotoAtual = 'Foto atual',
  id,
  className,
  ...props
}: AreaFotoProps) {
  const previaUrl = useMemo(
    () => (arquivo && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(arquivo) : undefined),
    [arquivo],
  )
  useEffect(
    () => () => {
      if (previaUrl) URL.revokeObjectURL(previaUrl)
    },
    [previaUrl],
  )
  const imagem = previaUrl ?? (arquivo ? undefined : fotoAtualUrl)

  return (
    <div className={cn('space-y-2', className)}>
      <input
        id={id}
        type="file"
        accept={FOTO_TIPOS_ACEITOS.join(',')}
        className="peer sr-only"
        onChange={(e) => {
          onArquivoChange(e.target.files?.[0] ?? undefined)
          e.target.value = '' // permite escolher o mesmo arquivo de novo
        }}
        {...props}
      />
      <label
        htmlFor={id}
        className={cn(
          'flex min-h-32 cursor-pointer items-center justify-center gap-4 rounded-lg border-2 border-dashed border-input bg-muted/40 p-4 text-sm text-muted-foreground transition-colors hover:border-ring hover:bg-accent/60',
          'peer-focus-visible:border-ring peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
          'peer-aria-invalid:border-destructive',
        )}
      >
        {imagem ? (
          <img
            src={imagem}
            alt={arquivo ? 'Prévia da imagem escolhida' : descricaoFotoAtual}
            className="size-20 shrink-0 rounded-md border bg-card object-cover"
          />
        ) : null}
        <span className="flex flex-col items-center gap-2 text-center">
          <ImagePlus className="size-7 text-primary" aria-hidden="true" />
          <span className="font-medium text-foreground">{imagem ? 'Trocar imagem' : 'Selecionar imagem'}</span>
          <span className="text-xs">JPG, PNG ou WEBP, até 4 MB</span>
        </span>
      </label>
      {arquivo ? (
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <span className="truncate" title={arquivo.name}>
            {arquivo.name}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => onArquivoChange(undefined)}
            aria-label="Remover a imagem escolhida"
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
