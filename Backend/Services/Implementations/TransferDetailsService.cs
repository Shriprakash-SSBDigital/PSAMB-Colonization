using Backend.Data;
using Backend.Helpers;
using Backend.Models.Dtos;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services.Implementations
{
    public class TransferDetailsService : ITransferDetailsService
    {
         
    
        private readonly ApplicationDbContext _context;
        public TransferDetailsService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<ApiResponse<List<TransferTypeDTO>>> GetAllTransferType()
        {
            try
            {
                var list = await _context.TransferType.AsNoTracking().Select(x => new TransferTypeDTO
                {
                    ID = x.ID,
                    TransferTypeName = x.TransferTypeName,
                })
                    .ToListAsync();

                return ApiResponse<List<TransferTypeDTO>>.Ok(list, "Plans fetched successfully");
            }
            catch (Exception ex)
            {
                return ApiResponse<List<TransferTypeDTO>>.Fail(ex.Message);
            }
        }

        public async Task<ApiResponse<TransferDetailsDTO>> SubmitTransferAsync(TransferDetailsDTO dto)
        {
            try
            {
                var transfer = new TransferDetails
                {
                    AllotteeCode = dto.PropertyCode,
                    PropertyID = dto.PropertyId,
                    MandiId = dto.MandiId,
                    BranchId = dto.BranchId,
                    DistrictId = dto.DistrictId,
                    PlotTypeId = dto.PlotTypeId,
                    PlotSize = dto.PlotSize,
                    PlotNo = dto.PlotNo,
                    AllotteeName = dto.CurrentOwnerName,
                    AllotteeFatherName = dto.FatherHusbandName,
                    AllotteeMobileNo = dto.MobileNumber,
                    AllotteeEmail = dto.Email,
                    AllotteeStateId = dto.OwnerStateID,
                    AllotteeDistrictId = dto.OwnerDistrtictID,
                    AllotteeCityId = dto.OwnerCityID,
                    AllotteeAddress = dto.Address,
                    AadharNumber = dto.AadhaarNumber,
                    PanNumber = dto.PanNumber,
                    TransferTypeID = dto.TransferTypeID,
                    WillOption = dto.WillOption,

                    LastPaymentReceipt = dto.LastPaymentReceipt,
                    NoDueCertificate = dto.NoDueCertificate,
                    BForm = dto.BForm,
                    ConveyanceDeed = dto.ConveyanceDeed,
                    SaleDeed = dto.SaleDeed,
                    PermissionToSellCertificate = dto.PermissionToSellCertificate,
                    PartnershipDeed = dto.PartnershipDeed,
                    NOCFromConcernedBank = dto.NOCFromConcernedBank,
                    DeathCertificate = dto.DeathCertificate,
                    LegalHeirCertificate = dto.LegalHeirCertificate,
                    PowerOfAttorney = dto.PowerOfAttorney,
                    RequiredNotarizedDocument = dto.RequiredNotarizedDocument,

                    Status = 1,
                    CreatedBy = dto.CreatedBy,
                    CreatedDate = DateTime.Now,
                    //SessionId = dto.SessionId
                };

                _context.TransferDetails.Add(transfer);
                await _context.SaveChangesAsync();

                _context.TransferDetails.Add(transfer);
                await _context.SaveChangesAsync();

                return ApiResponse<TransferDetailsDTO>.Ok( dto, "Transfer submitted successfully." );
            }
            catch (Exception ex)
            {
                var msg = ex.Message;

                if (ex.InnerException != null)
                    msg += " | " + ex.InnerException.Message;

                return ApiResponse<TransferDetailsDTO>.Fail(msg);
            }
        }

    }
}
