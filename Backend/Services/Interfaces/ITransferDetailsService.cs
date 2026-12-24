using Backend.Helpers;
using Backend.Models.Dtos;
using Backend.Models.DTOs;

namespace Backend.Services.Interfaces
{
    public interface ITransferDetailsService
    {
        Task<ApiResponse<List<TransferTypeDTO>>> GetAllTransferType();
        Task<ApiResponse<TransferDetailsDTO>> SubmitTransferAsync(TransferDetailsDTO dto);
        Task<ApiResponse<List<TransferDetailsDTO>>> GetTransferPropertyVerificationAsync(string? userId,string? searchCode, int districtId,int branchId,int mandiId);

        Task<ApiResponse<bool>> VerifyByClerkForTransferProperty(ClerkVerificationDto dto);
        Task<ApiResponse<List<UserDocumentDto>>> GetDocumentsByApplicantIdAsync(string applicantId,int transferId, int? documentCategoryId);
        Task<ApiResponse<TransferPropertySlotDto>> TransferSlotAsync(TransferPropertySlotDto dto);
    }
}
