class ApiError extends Error{
    constructor(statusCode , message = "Something went wrong" 
        , error = []){
            super(message),
            this.data = null,
            this.statusCode = statusCode,
            this.message = message,
            this.success = false,
            this.errors = error
    }
}

export {ApiError}