using Backend.Helpers;
using Backend.Models.DTOs;

namespace Backend.Services.Interfaces
{
    public interface ITransferDetailsService
    {
        Task<ApiResponse<List<TransferTypeDTO>>> GetAllTransferType();
        Task<ApiResponse<TransferDetailsDTO>> SubmitTransferAsync(TransferDetailsDTO dto);
    }
}
