import { Test, TestingModule } from '@nestjs/testing';
import { VesselTypesService } from './vessel-types.service';

describe('VesselTypesService', () => {
  let service: VesselTypesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VesselTypesService],
    }).compile();

    service = module.get<VesselTypesService>(VesselTypesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
