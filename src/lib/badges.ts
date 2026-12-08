export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'gold' | 'berry' | 'neutral'

const MAP: Record<string, BadgeTone> = {
  completed: 'success', paid: 'success', confirmed: 'success', accepted: 'success', delivered: 'success', sent: 'success',
  in_progress: 'info', partial: 'warning', maybe: 'warning', pending: 'gold', planned: 'berry',
  not_started: 'neutral', not_sent: 'neutral', unpaid: 'danger', declined: 'danger', cancelled: 'neutral',
  urgent: 'danger', high: 'warning', medium: 'gold', low: 'neutral',
  refund: 'info', advance: 'berry', final: 'success', other: 'neutral',
}

export const toneFor = (status: string): BadgeTone => MAP[status] ?? 'neutral'
