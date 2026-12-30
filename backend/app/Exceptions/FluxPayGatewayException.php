<?php

namespace App\Exceptions;

use RuntimeException;

class FluxPayGatewayException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly ?string $gatewayCode = null,
        public readonly int $httpStatus = 0,
    ) {
        parent::__construct($message);
    }
}
