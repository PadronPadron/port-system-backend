import { Test, TestingModule } from '@nestjs/testing';
import { VesselTypesController } from './vessel-types.controller';

describe('VesselTypesController', () => {
  let controller: VesselTypesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VesselTypesController],
    }).compile();

    controller = module.get<VesselTypesController>(VesselTypesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
