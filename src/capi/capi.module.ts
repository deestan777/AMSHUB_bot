import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CapiService } from './capi.service';
import { CapiController } from './capi.controller';
import { CapiEvent } from './capi.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CapiEvent]), 
  ],
  controllers: [CapiController],
  providers: [CapiService],
})
export class CapiModule {}
