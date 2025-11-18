import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CapiEvent } from './capi.entity'
import fetch from 'node-fetch'

@Injectable()
export class CapiService {
  constructor(
    @InjectRepository(CapiEvent)
    private readonly capiRepo: Repository<CapiEvent>,
  ) {}

  async processCapi(data: any, ip: string, ua: string) {
    // Add IP + UA
    data.user = data.user || {}
    data.user.client_ip_address = ip
    data.user.client_user_agent = ua

    // Geo lookup
    try {
      const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,city,regionName`)
      const geo = await res.json()
      if (geo.status === 'success') {
        data.user.country = geo.country
        data.user.ct = geo.city
        data.user.st = geo.regionName
      }
    } catch (e) {}

    // External ID fallback
    if (!data.user.external_id && data.click_id) {
      data.user.external_id = data.click_id
    }

    // Forward to LDCTRL
    let forward_http_code = null
    let forward_response = null
    let error = null
    try {
      const resp = await fetch('https://api.ldctrl.com/api/fb/capi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      forward_http_code = resp.status
      forward_response = await resp.text()
    } catch (e) {
      error = e.message
    }

    // 🟢 Завжди створюємо новий запис
    const entity = this.capiRepo.create({
      ...data,
      forward_http_code,
      forward_response,
      error,
    })

    return await this.capiRepo.save(entity)
  }

  async findAll() {
    return await this.capiRepo.find({
      order: { updated_at: 'DESC' },
      take: 100,
    })
  }
}
