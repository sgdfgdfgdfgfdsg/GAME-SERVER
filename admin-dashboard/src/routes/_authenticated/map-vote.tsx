import { createFileRoute } from '@tanstack/react-router'
import { Route as authenticatedRoute } from './route'
import { MapVotePage } from '@/features/rustylub/map-vote'

export const Route = createFileRoute('/_authenticated/map-vote')({ component: MapVoteRoute })

function MapVoteRoute() {
  const { me } = authenticatedRoute.useRouteContext()
  if (me.role === 'moderator') {
    return <div className="alert alert-danger">Управление голосованием доступно только администратору и владельцу.</div>
  }
  return <MapVotePage />
}
