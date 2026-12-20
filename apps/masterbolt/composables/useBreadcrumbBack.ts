/**
 * Composable for breadcrumb-based back navigation
 * Uses browser history to go back, following the user's navigation path
 */
export const useBreadcrumbBack = (fallbackRoute?: string) => {
  const router = useRouter()
  const route = useRoute()

  // Track navigation history in sessionStorage
  const NAVIGATION_STACK_KEY = 'masterbolt_nav_stack'
  const MAX_STACK_SIZE = 10

  const getNavigationStack = (): string[] => {
    if (typeof window === 'undefined') return []
    try {
      const stack = sessionStorage.getItem(NAVIGATION_STACK_KEY)
      return stack ? JSON.parse(stack) : []
    } catch {
      return []
    }
  }

  const addToStack = (path: string) => {
    if (typeof window === 'undefined') return
    try {
      const stack = getNavigationStack()
      // Don't add if it's the same as the last entry
      if (stack[stack.length - 1] !== path) {
        stack.push(path)
        // Limit stack size
        if (stack.length > MAX_STACK_SIZE) {
          stack.shift()
        }
        sessionStorage.setItem(NAVIGATION_STACK_KEY, JSON.stringify(stack))
      }
    } catch {
      // Ignore errors
    }
  }

  const getPreviousRoute = (): string | null => {
    const stack = getNavigationStack()
    // Get the second-to-last entry (previous route)
    if (stack.length >= 2) {
      return stack[stack.length - 2]
    }
    return null
  }

  // Track route changes
  if (typeof window !== 'undefined') {
    // Add current route to stack
    addToStack(route.path)
    
    // Watch for route changes and update stack
    watch(() => route.path, (newPath, oldPath) => {
      if (newPath !== oldPath) {
        addToStack(newPath)
      }
    })
  }

  const goBack = () => {
    if (typeof window === 'undefined') {
      router.push(fallbackRoute || '/catalog')
      return
    }

    const previousRoute = getPreviousRoute()
    
    // If we have a previous route in our stack, go to it
    if (previousRoute && previousRoute !== route.path) {
      // Remove only the current route from stack
      const stack = getNavigationStack()
      if (stack.length > 0 && stack[stack.length - 1] === route.path) {
        stack.pop() // Remove current
        sessionStorage.setItem(NAVIGATION_STACK_KEY, JSON.stringify(stack))
      }
      // Use replace to avoid adding to browser history (we're going back)
      router.replace(previousRoute)
    } else {
      // No previous route in stack - use fallback
      // Never use router.back() as it might go to homepage or external sites
      router.push(fallbackRoute || '/catalog')
    }
  }

  return {
    goBack
  }
}

