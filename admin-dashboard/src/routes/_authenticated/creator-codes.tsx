import { createFileRoute } from '@tanstack/react-router'
import { Route as authenticatedRoute } from './route'
import { CreatorCodesPage } from '@/features/rustylub/creator-codes'

export const Route = createFileRoute('/_authenticated/creator-codes')({ component: CreatorCodesRoute })

function CreatorCodesRoute() {
  const { me } = authenticatedRoute.useRouteContext()
  if (me.role === 'moderator') {
    return <div className="alert alert-danger">Управление кодами авторов доступно только администратору и владельцу.</div>
  }
  return <CreatorCodesPage />
}
