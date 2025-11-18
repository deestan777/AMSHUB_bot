import { Test, TestingModule } from '@nestjs/testing';
import { CapiController } from './capi.controller';

describe('CapiController', () => {
  let controller: CapiController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CapiController],
    }).compile();

    controller = module.get<CapiController>(CapiController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
