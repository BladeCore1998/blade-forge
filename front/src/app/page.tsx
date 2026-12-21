import HomeView from '../views/HomeView'
import { getSite } from '../lib/site'

export const dynamic = 'force-dynamic'

export default async function Home() {
  return <HomeView site={await getSite()} />
}
