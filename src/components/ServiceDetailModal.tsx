import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ChordProChartModal, type SongChart } from './ChordProChartModal'

export interface ServiceDetails { id: string; title: string; service_date: string; start_time: string; notes: string | null; playlist_url: string | null }
interface LineupMember { id: string; name: string; role: string }
interface SetlistSong { id: string; serviceKey: string | null; song: SongChart }

// Read-only view of one service. Used by the Calendar and by the member Dashboard.
export function ServiceDetailModal({ serviceId, onClose }: { serviceId: string; onClose: () => void }) {
  const [service, setService] = useState<ServiceDetails | null>(null)
  const [lineup, setLineup] = useState<LineupMember[]>([])
  const [setlist, setSetlist] = useState<SetlistSong[]>([])
  const [openSong, setOpenSong] = useState<SetlistSong | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Stop the page behind the window from scrolling.
  useEffect(() => {
    const elements = [document.body, document.documentElement]
    const previous = elements.map((element) => ({ overflow: element.style.overflow, touchAction: element.style.touchAction }))
    elements.forEach((element) => { element.style.overflow = 'hidden'; element.style.touchAction = 'none' })
    return () => elements.forEach((element, index) => { element.style.overflow = previous[index].overflow; element.style.touchAction = previous[index].touchAction })
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [serviceResult, lineupResult, setlistResult] = await Promise.all([
        supabase.from('services').select('id, title, service_date, start_time, notes, playlist_url').eq('id', serviceId).single(),
        supabase.from('service_assignments').select('id, role_id, profiles(full_name), music_roles(name)').eq('service_id', serviceId),
        supabase.from('setlists').select('id').eq('service_id', serviceId).is('archived_at', null).maybeSingle(),
      ])
      const songResult = setlistResult.data
        ? await supabase.from('setlist_songs').select('id, service_key, songs(id, title, artist, source_url, lyrics, chords, song_key, notation_mode, chart_sections, chordpro_source)').eq('setlist_id', setlistResult.data.id).order('position')
        : null
      if (cancelled) return
      const failed = serviceResult.error || lineupResult.error || setlistResult.error || songResult?.error
      if (failed) setError(failed.message)
      setService(serviceResult.data)
      setLineup((lineupResult.data || []).map((row: any) => ({ id: row.id, name: row.profiles?.full_name || 'Team member', role: row.music_roles?.name || 'Role' })))
      setSetlist((songResult?.data || []).filter((row: any) => row.songs).map((row: any) => ({ id: row.id, serviceKey: row.service_key, song: row.songs })))
      setLoading(false)
    }
    void load()
    return () => { cancelled = true }
  }, [serviceId])

  if (openSong) return <ChordProChartModal song={openSong.song} canEdit={false} initialViewKey={openSong.serviceKey} onClose={() => setOpenSong(null)} onSaved={() => {}} />

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="service-detail-modal" role="dialog" aria-modal="true" aria-label="Service details" onClick={(event) => event.stopPropagation()}>
        <button className="modal-close" aria-label="Close service details" onClick={onClose}>x</button>
        <p className="eyebrow">SERVICE DETAILS</p>
        {error && <p className="form-error">{error}</p>}
        {loading ? <p className="service-empty">Loading service...</p> : service && <>
          <h2>{service.title}</h2>
          <p className="detail-date">{new Date(service.service_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · {service.start_time.slice(0, 5)}</p>
          <div className="detail-description"><p className="eyebrow">DESCRIPTION</p><p>{service.notes || 'No description has been added for this service yet.'}</p></div>
          {service.playlist_url && <div className="detail-description"><p className="eyebrow">PLAYLIST</p><a href={service.playlist_url} target="_blank" rel="noreferrer">Open playlist</a></div>}
          <div className="detail-section">
            <p className="eyebrow">LINEUP</p>
            {lineup.length ? lineup.map((member) => <div className="detail-row" key={member.id}><strong>{member.name}</strong><span>{member.role}</span></div>) : <p className="detail-muted">The lineup has not been added yet.</p>}
          </div>
          <div className="detail-section">
            <p className="eyebrow">SETLIST</p>
            {setlist.length > 0 && <p className="detail-muted">Tap a song to open its chart.</p>}
            {setlist.length ? setlist.map((item, index) => (
              <button className="detail-row detail-song" key={item.id} onClick={() => setOpenSong(item)}>
                <strong>{index + 1}. {item.song.title}</strong>
                <span>{item.serviceKey || item.song.song_key ? `Key of ${item.serviceKey || item.song.song_key}` : item.song.artist || ''} -&gt;</span>
              </button>
            )) : <p className="detail-muted">The setlist has not been added yet.</p>}
          </div>
        </>}
        <button className="primary-button" onClick={onClose}>Close</button>
      </section>
    </div>
  )
}
