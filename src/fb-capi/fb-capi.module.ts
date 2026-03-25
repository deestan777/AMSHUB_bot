import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { FbCapiService } from './fb-capi.service'
import { FbCapiController } from './fb-capi.controller'
import { FbPixel } from './entities/fb-pixel.entity'
import { FbLog } from './entities/fb-log.entity'
import { FbLogArchive } from './entities/fb-log-archive.entity'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([FbPixel, FbLog, FbLogArchive]),
    AuthModule,
  ],
  controllers: [FbCapiController],
  providers: [FbCapiService],
  exports: [FbCapiService],
})
export class FbCapiModule {}
