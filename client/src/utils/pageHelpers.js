export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${formatDate(date)} ${new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)}`
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const apiError = error.response?.data?.error
  const message = apiError?.message || error.message || fallback
  const details = apiError?.details
  if (!Array.isArray(details) || details.length === 0) return message

  const formattedDetails = details
    .map(({ path, message: detail }) => `${Array.isArray(path) ? path.join('.') : path}: ${detail}`)
    .join('; ')
  return `${message} ${formattedDetails}`
}

export function readableStatus(status = '') {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}
