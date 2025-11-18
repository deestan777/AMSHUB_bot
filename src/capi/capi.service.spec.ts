import { Test, TestingModule } from '@nestjs/testing';
import { CapiService } from './capi.service';

describe('CapiService', () => {
  let service: CapiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CapiService],
    }).compile();

    service = module.get<CapiService>(CapiService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
