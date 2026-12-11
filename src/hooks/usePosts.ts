import { useMemo } from 'react'
import { getAllPosts, getPostBySlug } from '../utils/posts'

export function usePosts() {
  return useMemo(() => getAllPosts(), [])
}

export function usePost(slug: string) {
  return useMemo(() => getPostBySlug(slug), [slug])
}
