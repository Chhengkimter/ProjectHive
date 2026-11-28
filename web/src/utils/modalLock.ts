import { onUnmounted, watch, type Ref } from 'vue'

export function useModalLock(isOpen: Ref<boolean>, onEscape?: () => void) {
  function applyLock(locked: boolean) {
    const appEl = document.getElementById('app')
    if (locked) {
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      document.documentElement.classList.add('modal-open')
      document.body.classList.add('modal-open')
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
      }
      if (appEl) {
        appEl.inert = true
        appEl.setAttribute('aria-hidden', 'true')
      }
    } else {
      document.documentElement.classList.remove('modal-open')
      document.body.classList.remove('modal-open')
      document.body.style.paddingRight = ''
      if (appEl) {
        appEl.inert = false
        appEl.removeAttribute('aria-hidden')
      }
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && isOpen.value && onEscape) {
      onEscape()
    }
  }

  watch(isOpen, (open) => {
    applyLock(open)
    if (open) {
      window.addEventListener('keydown', handleKeydown)
    } else {
      window.removeEventListener('keydown', handleKeydown)
    }
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown)
    applyLock(false)
  })
}
