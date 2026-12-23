using Backend.Helpers;
using Backend.Models.Dtos;
using Backend.Models.DTOs;
using Backend.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Backend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TransferDetailsController : ControllerBase
    {
        private readonly ITransferDetailsService _transferService;

        public TransferDetailsController(ITransferDetailsService transferService)
        {
            _transferService = transferService;
        }

        [HttpGet("GetAllTransferType")]
        public async Task<IActionResult> GetAllTransferType()
        {
            var response = await _transferService.GetAllTransferType();
            return Ok(response);
        }

        [HttpPost("SubmitTransfer")]
        public async Task<IActionResult> SubmitTransfer([FromBody] TransferDetailsDTO dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var result = await _transferService.SubmitTransferAsync(dto);

            if (!result.Success)
                return BadRequest(result);

            return Ok(result);
        }

        [HttpGet("GetTransferPropertyVerification")]
        public async Task<IActionResult> GetTransferPropertyVerification(string? userid, string? searchCode, int districtId = 0, int branchId = 0, int mandiid = 0)
        {
            var response = await _transferService.GetTransferPropertyVerificationAsync(userid, searchCode, districtId, branchId, mandiid);

            return Ok(response);
        }

        [HttpPost("VerifyByClerkForTransferProperty")]
        public async Task<IActionResult> VerifyByClerkForTransferProperty([FromBody] ClerkVerificationDto dto)
        {
            if (dto == null || dto.Id == 0)
            {
                return BadRequest(new ApiResponse
                {
                    Success = false,
                    Message = "Invalid request"
                });
            }

            if (string.IsNullOrEmpty(dto.UserId))
            {
                var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!string.IsNullOrEmpty(userId))
                {
                    dto.UserId = userId;
                }
            }

            var result = await _transferService.VerifyByClerkForTransferProperty(dto);

            if (!result.Success)
            {
                return BadRequest(result);
            }

            return Ok(result);
        }

        [HttpGet("GetDocumentsByApplicantId")]
        public async Task<IActionResult> GetDocumentsByApplicantId( [FromQuery] string applicantId,[FromQuery] int transferId,[FromQuery] int? documentCategoryId)
        {
            var response = await _transferService.GetDocumentsByApplicantIdAsync(applicantId, transferId, documentCategoryId);

            return Ok(response);
        }

        [HttpPost("TransferSlotAsync")]
        public async Task<IActionResult> TransferSlotAsync([FromBody] TransferPropertySlotDto dto)
        {
            try
            {
                var result = await _transferService.TransferSlotAsync(dto);

                if (!result.Success)
                {
                    return BadRequest(result);
                }

                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    Success = false,
                    Message = "Something went wrong.",
                    Errors = new List<string> { ex.Message }
                });
            }
        }
    }
}
